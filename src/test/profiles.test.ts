import './memory-storage';
import { describe, expect, it } from 'vitest';
import {
  addDays,
  addProfile,
  addTime,
  dueItems,
  exportAll,
  getProfiles,
  getProgress,
  getSettings,
  importAll,
  lastDays,
  markRested,
  noteAnswer,
  removeProfile,
  restDue,
  setSettings,
  switchProfile,
  today
} from '../core/progress';
import { itemLabel, questionFor } from '../screens/Revision';

describe('profils', () => {
  it('un premier enfant existe, on en ajoute un, chacun a sa progression', () => {
    expect(getProfiles().length).toBe(1);
    setSettings({ name: 'Léo', session: 15 });
    const id = addProfile({ name: 'Zoé' });
    expect(getProfiles().map((p) => p.name)).toEqual(['Léo', 'Zoé']);
    switchProfile(id);
    expect(getSettings().name).toBe('Zoé');
    expect(getProgress().review).toEqual({});
    noteAnswer('nom:2', false);
    switchProfile(getProfiles()[0].id);
    expect(getProgress().review['nom:2']).toBeUndefined();
    // Micro et voix sont réglés pour l'iPad, pas par enfant.
    setSettings({ listen: 'sans' });
    switchProfile(id);
    expect(getSettings().listen).toBe('sans');
    setSettings({ listen: 'micro' });
  });
  it('sauvegarde et reprise', () => {
    const backup = JSON.parse(JSON.stringify(exportAll()));
    expect(backup.profiles.list.length).toBe(2);
    const zoe = getProfiles()[1].id;
    removeProfile(zoe);
    expect(getProfiles().length).toBe(1);
    expect(importAll({ app: 'autre chose' })).toBe(0);
    expect(importAll(backup)).toBe(2);
    expect(getProfiles().map((p) => p.name)).toEqual(['Léo', 'Zoé']);
    switchProfile(zoe);
    expect(getProgress().review['nom:2'].miss).toBe(1);
    switchProfile(getProfiles()[0].id);
  });
});

describe('révision espacée', () => {
  const d0 = new Date(2026, 11, 7, 12);
  it('ratée : revient demain ; réussie le jour prévu : 2, 4, 8, 16 jours plus tard, puis acquise', () => {
    noteAnswer('lire:sol:65', false, d0);
    expect(getProgress().review['lire:sol:65']).toEqual({ box: 0, due: today(addDays(d0, 1)), miss: 1 });
    expect(dueItems(getProgress(), d0)).not.toContain('lire:sol:65');
    // Réussie avant la date : rien ne change.
    noteAnswer('lire:sol:65', true, d0);
    expect(getProgress().review['lire:sol:65'].box).toBe(0);
    let d = addDays(d0, 1);
    expect(dueItems(getProgress(), d)).toContain('lire:sol:65');
    const gaps: number[] = [];
    for (let i = 0; i < 5; i++) {
      noteAnswer('lire:sol:65', true, d);
      const c = getProgress().review['lire:sol:65'];
      if (!c) break;
      const next = new Date(c.due + 'T12:00');
      gaps.push(Math.round((next.getTime() - d.getTime()) / 86400000));
      d = next;
    }
    expect(gaps).toEqual([2, 4, 8, 16]);
    expect(getProgress().review['lire:sol:65']).toBeUndefined();
  });
  it('les questions de révision', () => {
    expect(questionFor('lire:fa:53')?.act).toMatchObject({ kind: 'read', clef: 'fa', pool: [53] });
    expect(questionFor('lire:sol:66')?.act).toMatchObject({ choices: [0, 2, 4, 5, 6, 7, 9, 11] });
    expect(questionFor('touche:61:b')?.act).toMatchObject({ kind: 'find', pool: [61], flat: true });
    expect(questionFor('nom:4')?.act).toMatchObject({ kind: 'name', pool: [64] });
    expect(questionFor('bizarre')).toBeNull();
    expect(itemLabel('lire:sol:67')).toBe('lire sol (clé de sol)');
    expect(itemLabel('touche:61:b')).toBe('trouver ré♭ sur le clavier');
  });
});

describe('temps et pause', () => {
  it('le rappel vient après la séance prévue, une fois par jour', () => {
    const d = new Date(2026, 11, 8, 17);
    setSettings({ session: 15 });
    expect(restDue(getProgress(), getSettings(), d)).toBe(false);
    addTime(14 * 60, d);
    expect(restDue(getProgress(), getSettings(), d)).toBe(false);
    addTime(60, d);
    expect(restDue(getProgress(), getSettings(), d)).toBe(true);
    markRested(d);
    expect(restDue(getProgress(), getSettings(), d)).toBe(false);
    setSettings({ session: 0 });
    expect(restDue(getProgress(), getSettings(), addDays(d, 1))).toBe(false);
    expect(lastDays(7, getProgress(), d).map((x) => x.minutes)).toEqual([0, 0, 0, 0, 0, 0, 15]);
  });
});
