// Défis sans écran : à faire au piano, iPad fermé. Un par jour, selon ce que l'enfant sait déjà.
// after : étape qu'il faut avoir finie (0 = dès le début).

export const CHALLENGES: { text: string; after: number }[] = [
  { text: 'Joue une musique d’éléphant tout en bas du piano, puis une musique de souris tout en haut.', after: 0 },
  { text: 'Invente une petite musique pour ton doudou.', after: 0 },
  { text: 'Joue une musique de pluie : des notes aiguës, toutes légères.', after: 0 },
  { text: 'Invente une musique sur les touches noires seulement.', after: 1 },
  { text: 'Trouve tous les do du piano, de gauche à droite.', after: 2 },
  { text: 'Joue do, ré, mi, fa, sol en chantant le nom des notes.', after: 3 },
  { text: 'Tape le rythme de ton prénom dans tes mains, puis joue-le sur une touche.', after: 4 },
  { text: 'Joue Au clair de la lune à quelqu’un de ta famille.', after: 6 },
  { text: 'Joue Au clair de la lune les yeux fermés.', after: 6 },
  { text: 'Apprends une chanson à quelqu’un : montre-lui les touches.', after: 6 },
  { text: 'Joue une petite musique avec la main gauche toute seule.', after: 7 },
  { text: 'Fais un concert de 3 chansons pour ta famille.', after: 8 },
  { text: 'Joue Frère Jacques en canon : quelqu’un commence après toi.', after: 8 },
  { text: 'Joue ta chanson préférée sans regarder tes mains.', after: 9 },
  { text: 'Joue une chanson toute douce, puis la même très fort.', after: 11 },
  { text: 'Accompagne quelqu’un qui chante, avec les accords Do, Fa et Sol.', after: 14 }
];

/** Le défi du jour : le même toute la journée, différent d'un jour à l'autre. */
export function challengeOfDay(doneSteps: (id: number) => boolean, day: string, seed = ''): string {
  const ok = CHALLENGES.filter((c) => c.after === 0 || doneSteps(c.after));
  let h = 0;
  for (const ch of day + seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return ok[h % ok.length].text;
}
