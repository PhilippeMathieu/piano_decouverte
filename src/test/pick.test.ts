import { describe, expect, it } from 'vitest';
import { pick } from '../ex/common';
import { makePattern } from '../core/rhythm';

describe('tirage des questions', () => {
  it('ne repose pas deux fois de suite la même question quand il y a le choix', () => {
    const memo: Record<string, unknown> = {};
    let last = pick(memo, 'k', [1, 2, 3]);
    for (let i = 0; i < 50; i++) {
      const v = pick(memo, 'k', [1, 2, 3]);
      expect(v).not.toBe(last);
      last = v;
    }
  });
  it('repose la même question si toutes sont identiques (bug « Tape les noires » bloqué à la 2e question)', () => {
    const memo: Record<string, unknown> = {};
    for (let q = 0; q < 4; q++) {
      const pool = Array.from({ length: 6 }, () => makePattern(1));
      expect(pick(memo, 'pattern', pool)).toBe('1 1 1 1 | 1 1 1 1');
    }
  });
});
