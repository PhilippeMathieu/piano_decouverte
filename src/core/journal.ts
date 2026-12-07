// Journal de bord : ce qui s'est passé récemment (écrans, résultats, micro, erreurs).
// Il reste sur l'appareil ; il n'en sort que si un parent l'envoie avec « Signaler un problème ».
import { load, save } from './storage';

const MAX = 150;
let lines: string[] = load<string[]>('journal', []).filter((l) => typeof l === 'string');
let timer = 0;
const pad = (n: number) => String(n).padStart(2, '0');

export function logEvent(text: string) {
  const d = new Date();
  lines.push(`${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${text}`);
  if (lines.length > MAX) lines = lines.slice(-MAX);
  clearTimeout(timer);
  timer = window.setTimeout(() => save('journal', lines), 800);
}
export const journal = () => lines.slice();
