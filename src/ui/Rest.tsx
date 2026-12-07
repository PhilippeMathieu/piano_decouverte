// Le rappel de pause : jamais au milieu d'un exercice, une seule fois par jour, et l'enfant peut continuer.
import { STEPS } from '../content/steps';
import { challengeOfDay } from '../content/challenges';
import { currentProfile, getProgress, markRested, secondsToday, stepDone, today } from '../core/progress';
import { Say, go } from './bits';

export function todayChallenge() {
  const p = getProgress();
  return challengeOfDay((id) => {
    const s = STEPS.find((x) => x.id === id);
    return !!s && stepDone(s, p);
  }, today(), currentProfile().id);
}

/** Carte de fin de séance : bravo, défi sans écran, « J'arrête » ou « Encore un peu ». */
export function RestCard({ onMore }: { onMore: () => void }) {
  const min = Math.round(secondsToday() / 60);
  return (
    <div class="card rest stack">
      <div class="rest-head">
        <span class="rest-icon" aria-hidden="true">
          🌙
        </span>
        <h2>{min} minutes de piano aujourd’hui, bravo !</h2>
      </div>
      <Say text={`C’est un bon moment pour faire une pause. Défi sans écran : ${todayChallenge()}`} />
      <div class="answers">
        <button
          class="btn ok big"
          onClick={() => {
            markRested();
            go('#/');
          }}
        >
          ✅ J’arrête pour aujourd’hui
        </button>
        <button
          class="btn"
          onClick={() => {
            markRested();
            onMore();
          }}
        >
          Encore un peu
        </button>
      </div>
    </div>
  );
}
