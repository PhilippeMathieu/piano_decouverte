// Faire entendre des notes, des chansons et des rythmes. Pendant que l'appli joue, le micro ignore ce qu'il entend.
// Une seule phrase à la fois : toute phrase (mélodie, suite de notes ou d'accords, rythme) coupe la précédente.
// Sans ça, « Écouter » touché deux fois, ou une réponse donnée avant la fin, empilait les sons.
// Une touche du clavier (playNote) ne coupe rien : on peut jouer plusieurs notes à la suite.
import { useEffect, useState } from 'preact/hooks';
import { Ev } from './music';
import { audio, click, drum, now, onLoadState, piano, playChord, silence, soundsReady, whenReady } from './audio/engine';
import { STYLES, Style, accompaniment, harmonize } from './accomp';

/** Force jouée « à la main » : ± 6 % autour de v (deux notes identiques sonnent mécanique). */
export const human = (v: number, spread = 0.06) => Math.max(0.05, Math.min(1, v * (1 + (Math.random() * 2 - 1) * spread)));

let busyUntil = 0;
/** Vrai tant que l'appli joue (plus 0,4 s de résonance) : le micro ne doit pas prendre ce son pour l'enfant. */
export const appPlaying = () => now() < busyUntil + 0.4;
const busy = (end: number) => (busyUntil = Math.max(busyUntil, end));

export function stopAll() {
  silence();
  busyUntil = 0;
  timers.forEach(clearTimeout);
  timers.length = 0;
}
const timers: number[] = [];

/** Une note (ou plusieurs ensemble). */
export function playNote(midi: number | number[], dur = 0.9, vel = 0.6) {
  audio();
  const t = now() + 0.03;
  const ns = Array.isArray(midi) ? midi : [midi];
  if (ns.length > 1) playChord(ns, t, dur, vel, 0.015);
  else piano(ns[0], t, dur, vel);
  busy(t + dur);
}

/** Notes l'une après l'autre (gap secondes) ; vel : force (une par note ou pour toutes). */
export function playRow(midis: number[], gap = 0.6, dur = gap * 0.95, vel: number | number[] = 0.6) {
  stopAll();
  audio();
  const t0 = now() + 0.05;
  // Une force donnée note par note est voulue (doux/fort) : on n'y touche pas.
  midis.forEach((m, i) => piano(m, t0 + i * gap, dur, Array.isArray(vel) ? (vel[i] ?? 0.6) : human(vel)));
  busy(t0 + midis.length * gap);
}

/** Accords l'un après l'autre (gap secondes) ; onChord(i) quand le i-ème sonne. */
export function playChords(chords: number[][], gap = 1.1, onChord?: (i: number) => void) {
  stopAll();
  audio();
  const t0 = now() + 0.05;
  chords.forEach((c, i) => {
    playChord(c, t0 + i * gap, gap * 0.95, human(0.5), 0.012);
    if (onChord) timers.push(window.setTimeout(() => onChord(i), (t0 + i * gap - now()) * 1000));
  });
  busy(t0 + chords.length * gap);
  return chords.length * gap;
}

/** Le style de l'accompagnement en cours (pour l'afficher pendant l'écoute). */
export let lastStyle: Style | null = null;

/**
 * Joue une mélodie, avec sa main gauche écrite (left) ou un accompagnement automatique (accomp) dont le style
 * est tiré au hasard à chaque écoute. onNote(i) est appelé quand la i-ème note jouée sonne (pour la faire briller).
 * Renvoie la durée totale (s).
 */
export function playTune(
  tune: Ev[],
  bpm: number,
  opts: { left?: Ev[]; onNote?: (i: number) => void; from?: number; meter?: number; pickup?: number; accomp?: boolean } = {}
): number {
  stopAll();
  audio();
  const meter = opts.meter ?? 4;
  const pickup = opts.pickup ?? 0;
  const start = opts.from ?? 0;
  // Jamais deux fois de suite le même style.
  const others = STYLES.filter((x) => x !== lastStyle);
  const style: Style | null = opts.accomp && !opts.left && start === 0 ? others[Math.floor(Math.random() * others.length)] : null;
  lastStyle = style;
  /** Force d'une note selon sa place : le 1er temps appuyé, le temps fort du milieu un peu, le reste plus léger. */
  const shape = (pos: number, base: number) => {
    const inBar = (((pos - pickup) % meter) + meter) % meter;
    const accent = inBar < 0.01 ? 0.1 : meter === 4 && Math.abs(inBar - 2) < 0.01 ? 0.04 : Number.isInteger(inBar) ? 0 : -0.05;
    return human(base + accent);
  };
  const beat = 60 / bpm;
  const t0 = now() + 0.1;
  // Boîte à musique : la mélodie une octave plus haut (si elle n'y est pas déjà), notes brèves.
  const high = style === 'boite' && Math.max(...tune.flatMap((e) => e.notes), 0) < 79 ? 12 : 0;
  let t = 0;
  let k = 0;
  tune.forEach((e, idx) => {
    if (idx < start) {
      if (e.notes.length) k++;
      return;
    }
    if (e.notes.length) {
      const at = t0 + t;
      const v = shape(t / beat, 0.56);
      const dur = style === 'boite' ? Math.min(e.dur, 1) * beat * 0.6 : e.dur * beat * 0.92;
      e.notes.forEach((m) => piano(m + high, at, dur, v));
      const i = k++;
      if (opts.onNote) timers.push(window.setTimeout(() => opts.onNote!(i), (at - now()) * 1000));
    }
    t += e.dur * beat;
  });
  if (opts.left && start === 0) {
    let tl = 0;
    for (const e of opts.left) {
      const v = shape(tl / beat, 0.4);
      e.notes.forEach((m) => piano(m, t0 + tl, e.dur * beat * 0.95, v));
      tl += e.dur * beat;
    }
  }
  if (style) {
    const hits = accompaniment(harmonize(tune, meter, pickup), meter, pickup, style, bpm > 96);
    for (const h of hits) {
      const at = t0 + h.t * beat;
      if (h.drum) drum(h.drum, at, h.vel);
      else h.notes.forEach((m) => piano(m, at, h.dur * beat * 0.95, human(h.vel)));
    }
  }
  busy(t0 + t);
  return t;
}

/** Accord majeur ou mineur, plaqué puis arpégé. */
export function playMood(root: number, minor: boolean) {
  const n = [root, root + (minor ? 3 : 4), root + 7];
  stopAll();
  audio();
  const t = now() + 0.05;
  playChord(n, t, 1.1, 0.5, 0.01);
  n.forEach((m, i) => piano(m, t + 1.3 + i * 0.32, 0.5, 0.55));
  piano(n[0] + 12, t + 1.3 + 3 * 0.32, 0.9, 0.55);
  busy(t + 3);
}

/** Tic du métronome (bois). */
export function tick(when: number, accent = false) {
  click(when, accent);
}
/** Coup de rythme joué par l'appli (une note de piano bien sèche) ; le 1er temps de la mesure un peu plus fort. */
export function hit(when: number, midi = 72, accent = false) {
  piano(midi, when, 0.18, human(accent ? 0.72 : 0.6));
}

/**
 * Petite fanfare de fin : jamais deux fois la même (motif et tonalité au hasard), plus fournie avec 3 étoiles
 * ou un autocollant ; avec 0 étoile, un petit motif doux qui monte (« on y est presque »), jamais triste.
 */
export function fanfare(stars: number, sticker = false) {
  stopAll();
  audio();
  const root = 60 + [0, 2, 5, 7][Math.floor(Math.random() * 4)];
  const t0 = now() + 0.12;
  const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  let notes: number[];
  let gap: number;
  if (stars === 0) {
    notes = pick([[0, 2, 4], [0, 4, 5], [-5, 0, 2]]);
    gap = 0.2;
  } else if (stars === 3 || sticker) {
    notes = pick([[0, 4, 7, 12, 16], [0, 4, 7, 4, 7, 12], [7, 4, 7, 12, 16], [0, 2, 4, 7, 12]]);
    gap = 0.1;
  } else {
    notes = pick([[0, 4, 7], [7, 4, 7], [0, 7, 12], [4, 7, 12]]);
    gap = 0.12;
  }
  notes.forEach((n, i) => piano(root + n, t0 + i * gap, gap * 1.1, human(stars ? 0.55 : 0.38)));
  const end = t0 + notes.length * gap;
  if (stars > 0) playChord([root, root + 4, root + 7, root + 12], end, stars === 3 || sticker ? 1.2 : 0.7, human(0.42), 0.02);
  busy(end + 1.2);
}

/** Les sons sont-ils chargés ? (se met à jour tout seul) */
export function useSoundsReady() {
  const [ready, setReady] = useState(soundsReady());
  useEffect(() => onLoadState((st) => setReady(st === 'ready')), []);
  return ready;
}
export { audio, now, whenReady };
export { drum };
