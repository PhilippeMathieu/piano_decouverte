// Bilan pour les parents : temps joué sur 7 jours, régularité, réussites, notes à revoir.
import { STEPS } from '../content/steps';
import { dueItems, lastDays, stepsDone, streak, totalStars, useStore, weakItems } from '../core/progress';
import { itemLabel } from './Revision';

const DAY = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const DAY_LONG = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

export function Report() {
  const { progress, profile } = useStore();
  const days = lastDays(7, progress);
  const minutes = days.reduce((s, d) => s + d.minutes, 0);
  const played = days.filter((d) => d.minutes > 0 || d.done > 0).length;
  const done = days.reduce((s, d) => s + d.done, 0);
  const top = Math.max(profile.session || 15, ...days.map((d) => d.minutes), 1);
  const weak = weakItems(progress).slice(0, 6);
  const due = dueItems(progress).length;
  const name = profile.name || 'l’enfant';
  return (
    <div class="card stack">
      <h3>
        Bilan de {name} {profile.avatar}
      </h3>
      <div class="kpis">
        <div class="kpi">
          <b>{minutes} min</b>
          <span>sur 7 jours</span>
        </div>
        <div class="kpi">
          <b>{played} / 7</b>
          <span>jours joués</span>
        </div>
        <div class="kpi">
          <b>{done}</b>
          <span>exercices réussis</span>
        </div>
        <div class="kpi">
          <b>
            {stepsDone(progress)} / {STEPS.length}
          </b>
          <span>étapes finies · ⭐ {totalStars(progress)}</span>
        </div>
        <div class="kpi">
          <b>🔥 {streak(progress)}</b>
          <span>jours de suite</span>
        </div>
      </div>
      <div class="bars" role="img" aria-label={days.map((d) => `${DAY_LONG[d.day.getDay()]} : ${d.minutes} min`).join(', ')}>
        {days.map((d) => (
          <div key={d.key} class={'bar' + (d.minutes === 0 ? ' empty' : profile.session > 0 && d.minutes > profile.session ? ' over' : '')}>
            <span>{d.minutes || ''}</span>
            <i style={{ height: `${(Math.max(d.minutes, 0) / top) * 100}%` }} />
            <span>{DAY[d.day.getDay()]}</span>
          </div>
        ))}
      </div>
      <p class="hint">
        Minutes par jour. Le temps compte seulement quand l’enfant touche l’écran ou joue (pas l’iPad oublié allumé).
        {profile.session > 0 ? ` En orange : plus que la séance prévue (${profile.session} min).` : ''}
      </p>
      <h3 style={{ marginTop: '8px' }}>Notes à revoir</h3>
      {weak.length ? (
        <>
          <ul class="weak">
            {weak.map(([item, c]) => (
              <li key={item}>
                {itemLabel(item)}
                <span>ratée {c.miss} fois</span>
              </li>
            ))}
          </ul>
          <p class="hint">
            {due ? `${due} à revoir aujourd’hui : « Révision du jour » sur l’accueil.` : 'Prochaine révision dans les jours qui viennent.'} Une note revue sans erreur 5 fois de suite (sur 1 mois) disparaît de la liste.
          </p>
        </>
      ) : (
        <p class="hint">Aucune note ratée pour l’instant.</p>
      )}
    </div>
  );
}
