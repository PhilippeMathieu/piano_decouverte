// Faire entendre des notes, des chansons et des rythmes. Pendant que l'appli joue, le micro ignore ce qu'il entend.
// Une seule phrase à la fois : toute phrase (mélodie, suite de notes ou d'accords, rythme) coupe la précédente.
// Sans ça, « Écouter » touché deux fois, ou une réponse donnée avant la fin, empilait les sons.
// Une touche du clavier (playNote) ne coupe rien : on peut jouer plusieurs notes à la suite.
import { useEffect, useState } from 'preact/hooks';
import { Ev } from './music';
import { audio, click, now, onLoadState, piano, playChord, silence, soundsReady, whenReady } from './audio/engine';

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

/**
 * Joue une mélodie (et sa main gauche). onNote(i) est appelé quand la i-ème note jouée sonne (pour la faire briller).
 * Renvoie la durée totale (s).
 */
export function playTune(tune: Ev[], bpm: number, opts: { left?: Ev[]; onNote?: (i: number) => void; from?: number; meter?: number } = {}): number {
  stopAll();
  audio();
  const meter = opts.meter ?? 4;
  /** Force d'une note selon sa place : le 1er temps appuyé, le temps fort du milieu un peu, le reste plus léger. */
  const shape = (pos: number, base: number) => {
    const inBar = ((pos % meter) + meter) % meter;
    const accent = inBar < 0.01 ? 0.1 : meter === 4 && Math.abs(inBar - 2) < 0.01 ? 0.04 : Number.isInteger(inBar) ? 0 : -0.05;
    return human(base + accent);
  };
  const beat = 60 / bpm;
  const t0 = now() + 0.1;
  let t = 0;
  let k = 0;
  const start = opts.from ?? 0;
  tune.forEach((e, idx) => {
    if (idx < start) {
      if (e.notes.length) k++;
      return;
    }
    if (e.notes.length) {
      const at = t0 + t;
      const v = shape(t / beat, 0.56);
      e.notes.forEach((m) => piano(m, at, e.dur * beat * 0.92, v));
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

/** Les sons sont-ils chargés ? (se met à jour tout seul) */
export function useSoundsReady() {
  const [ready, setReady] = useState(soundsReady());
  useEffect(() => onLoadState((st) => setReady(st === 'ready')), []);
  return ready;
}
export { audio, now, whenReady };
export { drum } from './audio/engine';
