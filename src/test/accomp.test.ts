import { describe, expect, it } from 'vitest';
import { SONGS, songById } from '../content/songs';
import { detectKey, harmonize } from '../core/accomp';

const chords = (id: string) => {
  const s = songById(id);
  return harmonize(s.tune, s.beats, s.pickup ?? 0).map((g) => g.name + (g.len < s.beats ? `(${g.len})` : ''));
};

describe('accompagnement automatique', () => {
  it('trouve la tonalité', () => {
    expect(detectKey(songById('lune').tune)).toEqual({ tonic: 0, minor: false });
    expect(detectKey(songById('lune-sol').tune)).toEqual({ tonic: 7, minor: false });
    expect(detectKey(songById('tetris').tune)).toEqual({ tonic: 9, minor: true });
  });
  it('harmonise comme on l’attend', () => {
    // Au clair de la lune : Do | Do Sol | Do Sol | Do
    expect(chords('lune').slice(0, 6)).toEqual(['Do', 'Do(2)', 'Sol(2)', 'Do(2)', 'Sol(2)', 'Do']);
    // Marie avait un agneau : Do Do Sol Do
    expect(chords('agneau').slice(0, 4)).toEqual(['Do', 'Do', 'Sol', 'Do']);
    // Tetris : Mi Lam Mi Lam
    expect(chords('tetris').slice(0, 4)).toEqual(['Mi7', 'Lam', 'Mi7', 'Lam']);
  });
  it.each(SONGS.filter((s) => !s.left).map((s) => [s.id, s] as const))('%s : finit sur la tonique, commence sur la tonique ou la dominante, mesures complètes', (_, s) => {
    const segs = harmonize(s.tune, s.beats, s.pickup ?? 0);
    const k = detectKey(s.tune);
    expect(segs[segs.length - 1].root).toBe(k.tonic);
    const first = segs.find((g) => g.t >= (s.pickup ?? 0))!;
    expect([k.tonic, (k.tonic + 7) % 12]).toContain(first.root);
    const total = s.tune.reduce((a, e) => a + e.dur, 0);
    expect(segs.reduce((a, g) => a + g.len, 0)).toBeCloseTo(total, 5);
  });
});
