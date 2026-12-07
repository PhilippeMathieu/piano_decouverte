import './memory-storage';
import { expect, it } from 'vitest';

it('reprend la progression d’avant les profils (prénom, objectif, étoiles, leçons)', async () => {
  localStorage.setItem('pd:settings', JSON.stringify({ name: 'Léo', listen: 'sans', voice: true, daily: 5 }));
  localStorage.setItem('pd:progress', JSON.stringify({ lessons: { 'l1-touches': true }, stars: { 'e1-g2': 3 }, days: { '2026-11-02': 2 } }));
  const p = await import('../core/progress');
  expect(p.getProfiles()).toHaveLength(1);
  expect(p.getSettings()).toMatchObject({ name: 'Léo', daily: 5, listen: 'sans', voice: true, session: 15 });
  expect(p.getProgress()).toMatchObject({ lessons: { 'l1-touches': true }, stars: { 'e1-g2': 3 }, days: { '2026-11-02': 2 }, secs: {}, review: {} });
  expect(JSON.parse(localStorage.getItem('pd:progress:p1')!).stars).toEqual({ 'e1-g2': 3 });
});
