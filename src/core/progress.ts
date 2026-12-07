// Progression de chaque enfant, sur l'appareil : profils, leçons lues, étoiles, temps joué, notes à revoir, réglages.
// Rangement : « profiles » (la liste et l'enfant en cours), « progress:<id> » (un par enfant), « settings » (micro, voix).
import { useEffect, useState } from 'preact/hooks';
import { load, merge, save } from './storage';
import { STEPS } from '../content/steps';
import type { Exercise, Step } from '../content/types';

/** Une note à revoir : boîte (0 = ratée récemment … 4), prochaine révision, nombre d'erreurs. */
export interface Card {
  box: number;
  due: string;
  miss: number;
}

export interface Progress {
  lessons: Record<string, boolean>;
  /** Meilleur nombre d'étoiles (0 à 3) par exercice ; ≥ 1 = réussi. */
  stars: Record<string, number>;
  /** Exercices réussis par jour (« 2026-10-24 » → nombre). */
  days: Record<string, number>;
  /** Secondes passées dans les leçons et exercices, par jour. */
  secs: Record<string, number>;
  /** Notes à revoir, par élément (« lire:sol:67 », « touche:62 », « nom:2 »). */
  review: Record<string, Card>;
  /** Dernier jour où le rappel « c'est le moment de faire une pause » a été montré. */
  rested: string;
}

export interface Profile {
  id: string;
  name: string;
  avatar: string;
  /** Âge (0 = pas indiqué). */
  age: number;
  /** Exercices réussis visés par jour. */
  daily: number;
  /** Minutes de séance avant le rappel de pause (0 = pas de rappel). */
  session: number;
}

/** Réglages vus par l'appli : ceux de l'appareil (micro, voix) et ceux de l'enfant en cours. */
export interface Settings {
  name: string;
  avatar: string;
  age: number;
  daily: number;
  session: number;
  /** Écoute au piano : micro, ou validation à la main (sans micro). */
  listen: 'micro' | 'sans';
  /** Lire les consignes à voix haute dès qu'elles s'affichent. */
  voice: boolean;
}

interface Device {
  listen: 'micro' | 'sans';
  voice: boolean;
}
interface Profiles {
  list: Profile[];
  current: string;
}

export const AVATARS = ['🦊', '🐼', '🐸', '🦁', '🐢', '🦄', '🐙', '🐧', '🐯', '🐨'];
const EMPTY: Progress = { lessons: {}, stars: {}, days: {}, secs: {}, review: {}, rested: '' };
const DEFAULT_PROFILE: Profile = { id: '', name: '', avatar: '🦊', age: 0, daily: 3, session: 15 };
const DEFAULT_DEVICE: Device = { listen: 'micro', voice: false };

// ---------------------------------------------------------------- Chargement (et reprise de l'ancienne progression)

let device: Device;
let profiles: Profiles;
let progress: Progress;

function init() {
  // Avant les profils, le prénom et l'objectif du jour étaient dans « settings », la progression dans « progress ».
  const legacy = load('settings', { name: '', daily: 3, listen: 'micro' as Device['listen'], voice: false });
  device = { listen: legacy.listen === 'sans' ? 'sans' : 'micro', voice: legacy.voice };
  const stored = load<Profiles>('profiles', { list: [], current: '' });
  const list = stored.list.map((p) => merge(DEFAULT_PROFILE, p)).filter((p) => p.id);
  if (!list.length) {
    const first: Profile = { ...DEFAULT_PROFILE, id: 'p1', name: legacy.name, daily: legacy.daily || 3 };
    save('progress:p1', load('progress', EMPTY));
    profiles = { list: [first], current: 'p1' };
    save('profiles', profiles);
  } else profiles = { list, current: list.some((p) => p.id === stored.current) ? stored.current : list[0].id };
  progress = load('progress:' + profiles.current, EMPTY);
}
init();

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());
const saveProgress = () => save('progress:' + profiles.current, progress);

export const getProgress = () => progress;
export const getProfiles = () => profiles.list;
export const currentProfile = (): Profile => profiles.list.find((p) => p.id === profiles.current) ?? profiles.list[0];

export function getSettings(): Settings {
  const p = currentProfile();
  return { name: p.name, avatar: p.avatar, age: p.age, daily: p.daily, session: p.session, listen: device.listen, voice: device.voice };
}

/** Change un réglage : micro et voix pour l'appareil, le reste pour l'enfant en cours. */
export function setSettings(s: Partial<Settings>) {
  const { listen, voice, ...child } = s;
  if (listen !== undefined || voice !== undefined) {
    device = { listen: listen ?? device.listen, voice: voice ?? device.voice };
    save('settings', device);
  }
  if (Object.keys(child).length) updateProfile(profiles.current, child);
  else emit();
}

// ---------------------------------------------------------------- Profils

export function switchProfile(id: string) {
  if (!profiles.list.some((p) => p.id === id)) return;
  profiles = { ...profiles, current: id };
  save('profiles', profiles);
  progress = load('progress:' + id, EMPTY);
  emit();
}

export function addProfile(p: Partial<Omit<Profile, 'id'>>): string {
  const id = 'p' + Date.now().toString(36);
  const used = new Set(profiles.list.map((x) => x.avatar));
  const avatar = p.avatar ?? AVATARS.find((a) => !used.has(a)) ?? AVATARS[0];
  profiles = { ...profiles, list: [...profiles.list, { ...DEFAULT_PROFILE, ...p, avatar, id }] };
  save('profiles', profiles);
  save('progress:' + id, EMPTY);
  emit();
  return id;
}

export function updateProfile(id: string, s: Partial<Omit<Profile, 'id'>>) {
  profiles = { ...profiles, list: profiles.list.map((p) => (p.id === id ? { ...p, ...s, id } : p)) };
  save('profiles', profiles);
  emit();
}

/** Supprime un enfant et sa progression (jamais le dernier). */
export function removeProfile(id: string) {
  if (profiles.list.length < 2) return;
  const list = profiles.list.filter((p) => p.id !== id);
  try {
    localStorage.removeItem('pd:progress:' + id);
  } catch {
    /* stockage bloqué */
  }
  const current = profiles.current === id ? list[0].id : profiles.current;
  profiles = { list, current };
  save('profiles', profiles);
  progress = load('progress:' + current, EMPTY);
  emit();
}

// ---------------------------------------------------------------- Sauvegarde dans un fichier

export interface Backup {
  app: 'piano-decouverte';
  version: 1;
  date: string;
  settings: Device;
  profiles: Profiles;
  progress: Record<string, Progress>;
}

export function exportAll(): Backup {
  const all: Record<string, Progress> = {};
  for (const p of profiles.list) all[p.id] = p.id === profiles.current ? progress : load('progress:' + p.id, EMPTY);
  return { app: 'piano-decouverte', version: 1, date: new Date().toISOString(), settings: device, profiles, progress: all };
}

/** Remplace tout par une sauvegarde ; renvoie le nombre d'enfants repris (0 si le fichier n'est pas une sauvegarde). */
export function importAll(data: unknown): number {
  const b = data as Partial<Backup> | null;
  if (!b || b.app !== 'piano-decouverte' || !b.profiles || !Array.isArray(b.profiles.list)) return 0;
  const list = b.profiles.list.map((p) => merge(DEFAULT_PROFILE, p)).filter((p) => p.id);
  if (!list.length) return 0;
  for (const p of list) save('progress:' + p.id, merge(EMPTY, b.progress?.[p.id]));
  device = merge(DEFAULT_DEVICE, b.settings);
  save('settings', device);
  profiles = { list, current: list.some((p) => p.id === b.profiles!.current) ? b.profiles.current : list[0].id };
  save('profiles', profiles);
  progress = load('progress:' + profiles.current, EMPTY);
  emit();
  return list.length;
}

// ---------------------------------------------------------------- Résultats

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

export function markLesson(id: string) {
  if (progress.lessons[id]) return;
  progress = { ...progress, lessons: { ...progress.lessons, [id]: true } };
  saveProgress();
  emit();
}

/** Enregistre un résultat ; renvoie ce qui vient d'être gagné (nouvelles étoiles, autocollant d'étape ou spécial). */
export function recordResult(ex: Exercise, stars: number): { newStars: number; sticker?: string; bonus?: string } {
  const before = progress.stars[ex.id] ?? 0;
  const step = STEPS.find((s) => s.exercises.some((e) => e.id === ex.id));
  const wasDone = step ? stepDone(step) : false;
  const d = today();
  progress = {
    ...progress,
    stars: { ...progress.stars, [ex.id]: Math.max(before, stars) },
    days: stars > 0 ? { ...progress.days, [d]: (progress.days[d] ?? 0) + 1 } : progress.days
  };
  saveProgress();
  emit();
  const sticker = step && !wasDone && stepDone(step) ? step.sticker : undefined;
  const bonus = ex.bonus && before === 0 && stars > 0 ? ex.bonus : undefined;
  return { newStars: Math.max(0, stars - before), sticker, bonus };
}

/** Une révision réussie compte pour l'objectif du jour et la série. */
export function recordPractice() {
  const d = today();
  progress = { ...progress, days: { ...progress.days, [d]: (progress.days[d] ?? 0) + 1 } };
  saveProgress();
  emit();
}

export function resetProgress() {
  progress = EMPTY;
  saveProgress();
  emit();
}

// ---------------------------------------------------------------- Temps joué et pause

/** Ajoute du temps passé (secondes), au jour `d`. */
export function addTime(secs: number, d = new Date()) {
  if (secs <= 0) return;
  const k = today(d);
  progress = { ...progress, secs: { ...progress.secs, [k]: (progress.secs[k] ?? 0) + secs } };
  saveProgress();
  emit();
}
export const secondsToday = (p = progress, d = new Date()) => p.secs[today(d)] ?? 0;
/** Minutes et exercices réussis par jour sur les `n` derniers jours (du plus ancien à aujourd'hui). */
export function lastDays(n = 7, p = progress, d = new Date()) {
  return Array.from({ length: n }, (_, i) => {
    const day = addDays(d, i - n + 1);
    const k = today(day);
    return { day, key: k, minutes: Math.round((p.secs[k] ?? 0) / 60), done: p.days[k] ?? 0 };
  });
}
/** Le rappel de pause est-il dû ? (séance du jour dépassée, pas encore montré aujourd'hui) */
export function restDue(p = progress, s = getSettings(), d = new Date()) {
  return s.session > 0 && secondsToday(p, d) >= s.session * 60 && p.rested !== today(d);
}
export function markRested(d = new Date()) {
  progress = { ...progress, rested: today(d) };
  saveProgress();
  emit();
}

// ---------------------------------------------------------------- Notes à revoir (révision espacée)

/** Jours avant la révision suivante, selon la boîte ; après la dernière, la note est acquise. */
export const INTERVALS = [1, 2, 4, 8, 16];

/**
 * Une réponse sur un élément (une note à lire, une touche à trouver).
 * Raté : il revient demain. Réussi le jour prévu (ou après) : il revient plus tard, puis disparaît.
 */
export function noteAnswer(item: string, ok: boolean, d = new Date()) {
  const c = progress.review[item];
  const review = { ...progress.review };
  if (!ok) review[item] = { box: 0, due: today(addDays(d, 1)), miss: (c?.miss ?? 0) + 1 };
  else if (c && c.due <= today(d)) {
    const box = c.box + 1;
    if (box >= INTERVALS.length) delete review[item];
    else review[item] = { box, due: today(addDays(d, INTERVALS[box])), miss: c.miss };
  } else return;
  progress = { ...progress, review };
  saveProgress();
  emit();
}
/** Éléments à revoir aujourd'hui, les plus ratés d'abord. */
export function dueItems(p = progress, d = new Date()): string[] {
  const t = today(d);
  return Object.entries(p.review)
    .filter(([, c]) => c.due <= t)
    .sort((a, b) => b[1].miss - a[1].miss)
    .map(([k]) => k);
}
/** Toutes les notes encore à revoir, les plus ratées d'abord. */
export const weakItems = (p = progress) => Object.entries(p.review).sort((a, b) => b[1].miss - a[1].miss);

// ---------------------------------------------------------------- Lecture

export const starsOf = (id: string, p = progress) => p.stars[id] ?? 0;
export const totalStars = (p = progress) => Object.values(p.stars).reduce((s, n) => s + n, 0);
export const maxStars = () => STEPS.reduce((s, st) => s + st.exercises.length * 3, 0);

export function stepDone(s: Step, p = progress) {
  return s.lessons.every((l) => p.lessons[l.id]) && s.exercises.every((e) => (p.stars[e.id] ?? 0) > 0);
}
/** Part de l'étape faite (0..1) : leçons lues et exercices réussis. */
export function stepShare(s: Step, p = progress) {
  const n = s.lessons.length + s.exercises.length;
  const done = s.lessons.filter((l) => p.lessons[l.id]).length + s.exercises.filter((e) => (p.stars[e.id] ?? 0) > 0).length;
  return done / n;
}
export const stickers = (p = progress) => STEPS.filter((s) => stepDone(s, p)).map((s) => s.sticker);
/** Autocollants spéciaux gagnés dans « Pour aller plus loin ». */
export const bonusStickers = (p = progress) => STEPS.flatMap((s) => (s.more ?? []).filter((e) => e.bonus && (p.stars[e.id] ?? 0) > 0).map((e) => e.bonus!));
/** Étapes finies. */
export const stepsDone = (p = progress) => STEPS.filter((s) => stepDone(s, p)).length;

export type Next = { type: 'lesson'; step: Step; id: string; title: string } | { type: 'exercise'; step: Step; ex: Exercise } | null;

/** La prochaine chose à faire : dans l'ordre du parcours, la première leçon non lue ou le premier exercice non réussi. */
export function nextThing(p = progress): Next {
  for (const s of STEPS) {
    const l = s.lessons.find((x) => !p.lessons[x.id]);
    if (l) return { type: 'lesson', step: s, id: l.id, title: l.title };
    const e = s.exercises.find((x) => !(p.stars[x.id] > 0));
    if (e) return { type: 'exercise', step: s, ex: e };
  }
  return null;
}

/** L'exercice qui suit dans l'étape (pour « Suivant »). */
export function after(ex: Exercise): Exercise | undefined {
  for (const s of STEPS) {
    const i = s.exercises.findIndex((e) => e.id === ex.id);
    if (i >= 0) return s.exercises[i + 1];
    const more = s.more ?? [];
    const j = more.findIndex((e) => e.id === ex.id);
    if (j >= 0) return more[j + 1];
  }
  return undefined;
}

/** Jours de suite avec au moins un exercice réussi (aujourd'hui compte s'il y en a, sinon on part d'hier). */
export function streak(p = progress, now = new Date()): number {
  const d = new Date(now);
  if (!p.days[today(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (p.days[today(d)]) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
export const doneToday = (p = progress) => p.days[today()] ?? 0;

/** Rafraîchit un composant à chaque changement de progression, de profil ou de réglage. */
export function useStore() {
  const [, set] = useState(0);
  useEffect(() => {
    const f = () => set((x) => x + 1);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);
  return { progress, settings: getSettings(), profiles: profiles.list, profile: currentProfile() };
}

/** Défi « sans faute » : seules les 3 étoiles comptent. */
export const finalStars = (ex: Exercise, raw: number) => (ex.perfect && raw < 3 ? 0 : raw);

/** Étoiles d'un quiz : réussi à partir de `need`, 3 étoiles sans faute. */
export function quizStars(score: number, n: number, need: number): number {
  if (score < need) return 0;
  if (score >= n) return 3;
  return score >= Math.ceil((need + n) / 2) ? 2 : 1;
}
/** Étoiles d'une chanson ou d'une suite, selon les fautes. */
export function playStars(mistakes: number, notes: number): number {
  const ok = Math.max(1, Math.round(notes / 8));
  if (mistakes <= Math.max(1, Math.round(notes / 25))) return 3;
  if (mistakes <= 2 * ok) return 2;
  if (mistakes <= 4 * ok) return 1;
  return 0;
}
