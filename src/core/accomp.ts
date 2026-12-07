// Accompagnement automatique des chansons : tonalité devinée, un accord par mesure (ou par demi-mesure),
// choisi parmi les accords de base de la tonalité. Le jeu (piano, arpège, pop, boîte à musique) est tiré au hasard
// à chaque écoute : la même chanson ne sonne jamais tout à fait pareil.
import { Ev, mod } from './music';

export type Style = 'piano' | 'arpege' | 'pop' | 'boite';
export const STYLES: Style[] = ['piano', 'arpege', 'pop', 'boite'];

export interface Key {
  tonic: number;
  minor: boolean;
}
export interface Segment {
  /** Début et durée, en temps depuis le début de la chanson. */
  t: number;
  len: number;
  /** Fondamentale (classe de hauteur) et notes de l'accord (classes de hauteur, fondamentale d'abord). */
  root: number;
  pcs: number[];
  name: string;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10, 11]; // mineur naturel + sensible (si♯ en la mineur)
const NAMES = ['Do', 'Do♯', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];

/** Notes jouées : début, durée, classe de hauteur (la plus haute si plusieurs). */
function notesOf(tune: Ev[]) {
  const out: { t: number; dur: number; pc: number }[] = [];
  let t = 0;
  for (const e of tune) {
    if (e.notes.length) out.push({ t, dur: e.dur, pc: mod(Math.max(...e.notes)) });
    t += e.dur;
  }
  return { notes: out, total: t };
}

/** La tonalité : celle dont la gamme couvre le mieux la mélodie, et qui finit sur sa tonique. */
export function detectKey(tune: Ev[]): Key {
  const { notes } = notesOf(tune);
  if (!notes.length) return { tonic: 0, minor: false };
  const last = notes[notes.length - 1];
  const first = notes[0];
  let best: Key = { tonic: 0, minor: false };
  let bestScore = -Infinity;
  for (let tonic = 0; tonic < 12; tonic++) {
    for (const minor of [false, true]) {
      const scale = (minor ? MINOR : MAJOR).map((x) => mod(tonic + x));
      let s = 0;
      for (const n of notes) s += scale.includes(n.pc) ? n.dur : -2 * n.dur;
      // Une chanson finit presque toujours sur sa tonique, et commence souvent sur une note de l'accord de tonique.
      if (last.pc === tonic) s += 4 + 2 * last.dur;
      const triad = [0, minor ? 3 : 4, 7].map((x) => mod(tonic + x));
      if (triad.includes(first.pc)) s += 1;
      if (!minor) s += 0.5; // à égalité, le majeur
      if (s > bestScore) {
        bestScore = s;
        best = { tonic, minor };
      }
    }
  }
  return best;
}

interface Cand {
  root: number;
  pcs: number[];
  name: string;
  prior: number;
}
/** Accords possibles : I, IV, V, V7, vi en majeur ; i, iv, V, V7, VI en mineur. */
function candidates(k: Key): Cand[] {
  const c = (deg: number, third: number, prior: number, suffix = '', seventh = false): Cand => {
    const root = mod(k.tonic + deg);
    const pcs = [root, mod(root + third), mod(root + 7)];
    if (seventh) pcs.push(mod(root + 10));
    return { root, pcs, name: NAMES[root] + suffix, prior };
  };
  return k.minor
    ? [c(0, 3, 0.4, 'm'), c(5, 3, 0.1, 'm'), c(7, 4, 0.2), c(7, 4, 0.1, '7', true), c(8, 4, 0)]
    : [c(0, 4, 0.4), c(5, 4, 0.15), c(7, 4, 0.25), c(7, 4, 0.1, '7', true), c(9, 3, 0, 'm')];
}

type Note = { t: number; dur: number; pc: number };

/**
 * Ce qu'un accord explique de la mélodie entre a et b : notes de l'accord en plus, autres notes en moins,
 * davantage sur le 1er temps de la mesure (et un peu sur le temps fort du milieu).
 */
function fit(notes: Note[], a: number, b: number, ch: Cand, barStart: number, meter: number) {
  let s = ch.prior;
  for (const n of notes) {
    const o = Math.min(b, n.t + n.dur) - Math.max(a, n.t);
    if (o <= 0) continue;
    const pos = n.t - barStart;
    const strong = Math.abs(pos) < 0.01 ? 1.5 : meter === 4 && Math.abs(pos - 2) < 0.01 ? 1.25 : 1;
    s += (ch.pcs.includes(n.pc) ? 1 : -0.7) * o * strong;
  }
  return s;
}

/**
 * Un accord par mesure (meter temps, après une levée de `pickup` temps) ; une mesure de 4 temps se coupe en deux
 * si deux accords l'expliquent nettement mieux. La dernière mesure est sur la tonique.
 */
export function harmonize(tune: Ev[], meter: number, pickup = 0, key = detectKey(tune)): Segment[] {
  const { notes, total } = notesOf(tune);
  const cands = candidates(key);
  const tonic = cands[0];
  const seg = (t: number, len: number, c: Cand): Segment => ({ t, len, root: c.root, pcs: c.pcs, name: c.name });
  const bars: [number, number][] = [];
  let t = 0;
  if (pickup > 0) {
    bars.push([0, pickup]);
    t = pickup;
  }
  while (t < total - 0.01) {
    bars.push([t, Math.min(meter, total - t)]);
    t += meter;
  }
  const out: Segment[] = [];
  bars.forEach(([a, len], i) => {
    const f = (x: number, y: number, c: Cand) => fit(notes, x, y, c, a, meter);
    const best = (x: number, y: number, among = cands) => among.reduce((p, q) => (f(x, y, q) > f(x, y, p) ? q : p));
    if (i === bars.length - 1) {
      // Fin : sur la tonique, précédée de la dominante si la mélodie la demande (« ré… do »).
      const doms = cands.filter((c) => c.root === mod(key.tonic + 7));
      const d = best(a, a + len / 2, doms);
      if (len >= 2 && f(a, a + len / 2, d) > f(a, a + len / 2, tonic) + 0.5) out.push(seg(a, len / 2, d), seg(a + len / 2, len / 2, tonic));
      else out.push(seg(a, len, tonic));
      return;
    }
    // Une chanson commence sur la tonique (1re mesure entière).
    const firstBar = i === (pickup > 0 ? 1 : 0);
    const whole = firstBar && f(a, a + len, tonic) + 1 >= f(a, a + len, best(a, a + len)) ? tonic : best(a, a + len);
    if (meter === 4 && len === 4 && !(firstBar && whole === tonic)) {
      const h1 = best(a, a + 2);
      const h2 = best(a + 2, a + 4);
      // Deux accords dans la mesure seulement s'ils expliquent nettement mieux la mélodie.
      if (h1.root !== h2.root && f(a, a + 2, h1) + f(a + 2, a + 4, h2) > f(a, a + 4, whole) + 1.2) {
        out.push(seg(a, 2, h1), seg(a + 2, 2, h2));
        return;
      }
    }
    out.push(seg(a, len, whole));
  });
  return out;
}

/** Notes de main gauche d'un accord, entre do 3 et si 3 (renversement le plus proche, sans saut). */
export const leftChord = (pcs: number[]) => pcs.map((pc) => 48 + pc).sort((x, y) => x - y);
/** Basse : la fondamentale entre do 2 et si 2. */
export const bassOf = (root: number) => 36 + mod(root);

export const STYLE_LABEL: Record<Style, string> = { piano: '🎹 piano', arpege: '🌊 arpèges', pop: '🥁 pop', boite: '🎁 boîte à musique' };

export interface Hit {
  /** En temps depuis le début ; durée en temps. */
  t: number;
  dur: number;
  notes: number[];
  vel: number;
  drum?: 'kick' | 'snare' | 'hat';
}

/** Ce que joue l'accompagnement, coup par coup, pour un style donné. */
export function accompaniment(segs: Segment[], meter: number, pickup: number, style: Style, fast = false): Hit[] {
  const out: Hit[] = [];
  for (const s of segs) {
    const chord = leftChord(s.pcs);
    const bass = bassOf(s.root);
    const third = mod(s.pcs[1] - s.pcs[0]);
    for (let k = 0; k < s.len - 0.01; k += 1) {
      const t = s.t + k;
      const p = mod(Math.round(t - pickup), meter);
      const left = Math.min(1, s.len - k);
      if (style === 'piano') {
        // « Boum-tchak » : basse sur les temps forts, accord sur les autres.
        if (p === 0) out.push({ t, dur: left, notes: [bass], vel: 0.44 });
        else if (meter === 4 && p === 2) out.push({ t, dur: left, notes: [bass + 7 <= 50 ? bass + 7 : bass - 5], vel: 0.38 });
        else out.push({ t, dur: Math.min(left, 0.8), notes: chord, vel: 0.28 });
      } else if (style === 'arpege') {
        // Accord égrené, de la basse vers l'aigu, en croches (en noires si la chanson va vite).
        const tones = [bass, bass + 7, bass + 12, bass + 12 + third];
        const order = meter === 3 ? [0, 1, 2, 1, 3, 1] : [0, 1, 2, 1, 3, 1, 2, 1];
        const steps = fast ? 1 : 2;
        for (let j = 0; j < steps; j++) {
          const sub = t + j / steps;
          if (sub >= s.t + s.len - 0.01) break;
          out.push({ t: sub, dur: 1.5, notes: [tones[order[(p * steps + j) % order.length]]], vel: j ? 0.26 : 0.32 });
        }
      } else if (style === 'pop') {
        // Accords tenus sur les temps forts, batterie légère.
        if (p === 0 || (meter === 4 && p === 2)) out.push({ t, dur: Math.min(s.len - k, 2), notes: [bass, ...chord], vel: 0.3 });
        if (p === 0 || (meter === 4 && p === 2)) out.push({ t, dur: 0, notes: [], vel: 0.24, drum: 'kick' });
        if (meter === 4 ? p % 2 === 1 : p > 0) out.push({ t, dur: 0, notes: [], vel: 0.16, drum: meter === 4 ? 'snare' : 'hat' });
        out.push({ t: t + 0.5, dur: 0, notes: [], vel: 0.07, drum: 'hat' });
      } else {
        // Boîte à musique : une note de l'accord par temps, légère, dans l'aigu.
        out.push({ t, dur: 0.6, notes: [60 + s.pcs[p % s.pcs.length]], vel: 0.22 });
      }
    }
  }
  return out;
}
