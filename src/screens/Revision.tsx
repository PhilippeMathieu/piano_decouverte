// Révision du jour : les notes ratées les jours d'avant reviennent au bon moment (1, 2, 4, 8 puis 16 jours plus tard).
// Sans piano, quelques questions : on ne rallonge pas le temps d'écran.
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Act } from '../content/types';
import { dueItems, noteAnswer, recordPractice, restDue } from '../core/progress';
import { NATURAL_PC, isBlack, nameOf, pcOf } from '../core/music';
import { Say, go } from '../ui/bits';
import { Mascot } from '../ui/Mascot';
import { RestCard } from '../ui/Rest';
import { QProps } from '../ex/common';
import { Find, Name, Read } from '../ex/screen';
import { fanfare, stopAll } from '../core/sound';
import { useActiveTime } from '../core/activity';
import { logEvent } from '../core/journal';

/** Au plus 6 questions par révision. */
export const REVISION_MAX = 6;

interface Question {
  say: string;
  act: Act;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Q: (p: QProps<any>) => preact.JSX.Element;
}

/** La question qui fait revoir un élément ; null si l'élément n'est pas reconnu. */
export function questionFor(item: string): Question | null {
  const [kind, a, b] = item.split(':');
  if (kind === 'lire' && (a === 'sol' || a === 'fa')) {
    const midi = Number(b);
    if (!Number.isFinite(midi)) return null;
    // Les boutons : les 7 notes, plus la note noire demandée s'il y en a une.
    const choices = isBlack(midi) ? [...NATURAL_PC, pcOf(midi)].sort((x, y) => x - y) : NATURAL_PC;
    return { say: 'Quelle est cette note ?', act: { kind: 'read', clef: a, pool: [midi], answer: 'name', choices }, Q: Read };
  }
  if (kind === 'touche') {
    const midi = Number(a);
    if (!Number.isFinite(midi)) return null;
    return { say: 'Touche la note demandée.', act: { kind: 'find', pool: [midi], flat: b === 'b' }, Q: Find };
  }
  if (kind === 'nom') {
    const pc = Number(a);
    if (!Number.isFinite(pc)) return null;
    return { say: 'Quelle est la note qui brille ?', act: { kind: 'name', pool: [60 + pc] }, Q: Name };
  }
  return null;
}

/** L'élément en mots, pour le bilan des parents. */
export function itemLabel(item: string): string {
  const [kind, a, b] = item.split(':');
  if (kind === 'lire') return `lire ${nameOf(Number(b))} (clé de ${a})`;
  if (kind === 'touche') return `trouver ${nameOf(Number(a), b === 'b')} sur le clavier`;
  if (kind === 'nom') return `nommer ${nameOf(60 + Number(a))}`;
  return item;
}

export function Revision() {
  const items = useMemo(() => dueItems().filter((i) => questionFor(i)).slice(0, REVISION_MAX), []);
  const [results, setResults] = useState<boolean[]>([]);
  const [rest, setRest] = useState(false);
  const memo = useMemo(() => ({}), []);
  useActiveTime();
  useEffect(() => () => stopAll(), []);
  const done = results.length >= items.length;
  const score = results.filter(Boolean).length;

  useEffect(() => {
    if (!done || !items.length) return;
    logEvent(`révision : ${score} sur ${items.length}`);
    if (score > 0) recordPractice();
    fanfare(score === items.length ? 3 : score > 0 ? 1 : 0);
    setRest(restDue());
  }, [done]);

  const q = done ? null : questionFor(items[results.length]);
  return (
    <div class="ex">
      <div class="ex-top">
        <button class="btn round" aria-label="Retour au chemin" onClick={() => go('#/')}>
          ✕
        </button>
        <div class="title">Révision du jour</div>
        <span class="tag ecran">📱 Sans piano</span>
      </div>
      <div class="dots">
        {items.map((_, k) => (
          <span key={k} class={k < results.length ? (results[k] ? 'ok' : 'bad') : k === results.length ? 'now' : ''} />
        ))}
      </div>
      {!items.length ? (
        <div class="result">
          <Mascot mood="happy" />
          <h1>Rien à revoir aujourd’hui !</h1>
          <button class="btn go big" onClick={() => go('#/')}>
            Retour au chemin
          </button>
        </div>
      ) : done ? (
        <div class="result">
          <Mascot mood={score === items.length ? 'happy' : 'think'} />
          <h1>{score === items.length ? 'Tout est revu !' : 'Révision finie !'}</h1>
          <p style={{ fontSize: '1.2rem' }}>
            {score} sur {items.length}
            {score < items.length ? ' · les notes ratées reviendront demain.' : ''}
          </p>
          {rest ? <RestCard onMore={() => setRest(false)} /> : null}
          <div class="answers" hidden={rest}>
            <button class="btn go big" onClick={() => go('#/')}>
              Retour au chemin
            </button>
          </div>
        </div>
      ) : q ? (
        <div class="stage">
          <Say text={q.say} auto={results.length === 0} />
          <q.Q
            key={results.length}
            act={q.act}
            qi={results.length}
            memo={memo}
            done={(ok: boolean) => {
              noteAnswer(items[results.length], ok);
              setResults((r) => [...r, ok]);
            }}
          />
        </div>
      ) : null}
      <div />
    </div>
  );
}
