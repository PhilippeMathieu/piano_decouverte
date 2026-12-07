// Temps passé à jouer : compté seulement dans les leçons et exercices, appli visible,
// et si l'enfant a touché l'écran ou joué une note dans la dernière minute et demie.
import { useEffect } from 'preact/hooks';
import { addTime } from './progress';

let last = 0;
/** Signe de vie : un toucher, une touche, une note entendue au micro. */
export const touchActivity = () => {
  last = performance.now();
};
if (typeof window !== 'undefined') {
  for (const ev of ['pointerdown', 'keydown'] as const) window.addEventListener(ev, touchActivity, { capture: true, passive: true });
}

const TICK = 5;
const IDLE = 90_000;

export function useActiveTime(active = true) {
  useEffect(() => {
    if (!active) return;
    touchActivity();
    let acc = 0;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible' && performance.now() - last < IDLE) acc += TICK;
      if (acc >= 30) {
        addTime(acc);
        acc = 0;
      }
    }, TICK * 1000);
    return () => {
      clearInterval(id);
      addTime(acc);
    };
  }, [active]);
}
