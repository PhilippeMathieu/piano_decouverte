import { render } from 'preact';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import './styles/app.css';
import { App } from './app';
import { setupInstall, setupUpdates } from './core/app/pwa';
import { onLoadState, preload } from './core/audio/engine';
import { logEvent } from './core/journal';
import { micLevel, onMicState } from './core/listen/mic';
import { APP_VERSION } from './core/version';

setupInstall();
setupUpdates();
// Journal de bord (pour « Signaler un problème ») : écrans, sons, micro, erreurs.
logEvent(`ouverture, version ${APP_VERSION}`);
addEventListener('hashchange', () => logEvent(`écran ${location.hash || '#/'}`));
addEventListener('error', (e) => logEvent(`erreur : ${e.message}`));
addEventListener('unhandledrejection', (e) => logEvent(`erreur : ${String(e.reason)}`));
onLoadState((st) => logEvent(`sons : ${st}`));
onMicState((st) => {
  logEvent(`micro : ${st}`);
  if (st === 'on') {
    setTimeout(() => {
      const l = micLevel();
      const db = (x: number) => (x > 0 ? Math.round(20 * Math.log10(x)) : '—');
      logEvent(`micro : bruit de fond ${db(l.floor)} dB, amplification ×${Math.round(l.gain)}, seuil ${db(l.gate)} dB`);
    }, 4000);
  }
});
// Les sons se chargent pendant que l'enfant regarde l'accueil (≈ 3,6 Mo, gardés hors ligne ensuite).
preload();
render(<App />, document.getElementById('app')!);
