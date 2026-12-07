// Signaler un problème : ce qui s'est passé (écrit par le parent), des infos sur l'appareil et le journal de bord,
// et si besoin 15 s de son du micro. Rien ne part tout seul : le parent choisit à qui l'envoyer (Mail, Messages…).
import { APP_VERSION } from '../core/version';
import { useState } from 'preact/hooks';
import { getSettings, nextThing, totalStars } from '../core/progress';
import { journal, logEvent } from '../core/journal';
import { micLevel, recordRaw, startMic, useMicRelease, wavOf } from '../core/listen/mic';
import { audioInfo, soundsReady } from '../core/audio/engine';
import { go } from '../ui/bits';

export function infos(what: string): string {
  const s = getSettings();
  const n = nextThing();
  const lvl = micLevel();
  const db = (x: number) => (x > 0 ? `${Math.round(20 * Math.log10(x))} dB` : '—');
  return [
    'Piano découverte : signalement',
    '',
    what.trim() || '(pas de description)',
    '',
    `Version : ${APP_VERSION}`,
    `Date : ${new Date().toLocaleString('fr-FR')}`,
    `Appareil : ${navigator.userAgent}`,
    `Écran : ${innerWidth} × ${innerHeight} (×${devicePixelRatio})`,
    `Écoute : ${s.listen === 'micro' ? 'micro' : 'sans micro'} · voix : ${s.voice ? 'oui' : 'non'} · sons chargés : ${soundsReady() ? 'oui' : 'non'}`,
    `Micro : bruit de fond ${db(lvl.floor)}, amplification ×${Math.round(lvl.gain)}, seuil ${db(lvl.gate)}`,
    `Son : contexte ${audioInfo().rate} Hz, ${audioInfo().state}, latence ${audioInfo().latency} ms, session ${audioInfo().session}`,
    `Enfant : étape ${n ? n.step.id : 'toutes finies'}, ${totalStars()} étoiles`,
    '',
    '--- Journal (derniers événements) ---',
    ...journal().slice(-60)
  ].join('\n');
}

/**
 * Envoie un signalement par le partage de l'iPad (Mail, Messages…), avec un son joint s'il y en a un.
 * Sans partage possible : le texte est copié et renvoyé pour être affiché. null : envoi annulé.
 */
export async function shareReport(text: string, wav?: Blob | null): Promise<{ msg: string; shown?: string } | null> {
  logEvent('signalement préparé');
  const files = wav ? [new File([wav], 'micro-15s.wav', { type: 'audio/wav' })] : [];
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  try {
    if (files.length && nav.canShare?.({ files })) {
      await navigator.share({ title: 'Piano découverte : signalement', text, files });
      return { msg: 'Envoyé, merci !' };
    }
    if (navigator.share) {
      await navigator.share({ title: 'Piano découverte : signalement', text });
      return { msg: wav ? 'Envoyé, merci ! (le son n’a pas pu être joint)' : 'Envoyé, merci !' };
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return null;
  }
  try {
    await navigator.clipboard.writeText(text);
    return { msg: 'Copié : colle-le dans un e-mail ou un message.', shown: text };
  } catch {
    return { msg: 'Sélectionne le texte ci-dessous et copie-le.', shown: text };
  }
}

export function Signal() {
  const [what, setWhat] = useState('');
  const [wav, setWav] = useState<Blob | null>(null);
  const [rec, setRec] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const [shown, setShown] = useState('');
  useMicRelease();

  const record = async () => {
    setMsg('');
    if (!(await startMic())) {
      setMsg('Le micro n’a pas pu démarrer.');
      return;
    }
    setRec(0);
    const r = await recordRaw(15, (s) => setRec(Math.min(15, Math.round(s))));
    setRec(null);
    if (r) setWav(wavOf(r.data, r.sampleRate));
  };

  const send = async () => {
    const r = await shareReport(infos(what), wav);
    if (!r) return;
    setMsg(r.msg);
    if (r.shown) setShown(r.shown);
  };

  return (
    <div class="page" style={{ maxWidth: '720px' }}>
      <div class="top">
        <button class="btn round" aria-label="Retour" onClick={() => go('#/parents')}>
          ←
        </button>
        <h1>Signaler un problème</h1>
      </div>
      <div class="card form">
        <div class="field">
          <label for="what">Qu’est-ce qui s’est passé ?</label>
          <textarea
            id="what"
            value={what}
            placeholder="Exemple : dans « Au clair de la lune », le 3ᵉ do n’est pas entendu ; le son craque quand…"
            onInput={(e) => setWhat((e.target as HTMLTextAreaElement).value)}
          />
          <p class="hint">Dis sur quel écran, ce que tu as fait, et ce que tu as entendu ou vu.</p>
        </div>
        <div class="field">
          <span class="label">Un problème de micro ?</span>
          <div class="row" style={{ flexWrap: 'wrap' }}>
            <button class="btn small" disabled={rec !== null} onClick={() => void record()}>
              {rec !== null ? `🔴 Enregistrement… ${rec} / 15 s` : wav ? '🔁 Réenregistrer 15 s' : '🎤 Enregistrer 15 s'}
            </button>
            {wav ? <span class="hint">✓ 15 s de son jointes ({Math.round(wav.size / 1024)} Ko)</span> : null}
          </div>
          <p class="hint">Pendant l’enregistrement, joue au piano ce qui pose problème. Le son ne sert qu’à régler l’écoute.</p>
        </div>
        <button class="btn go" onClick={() => void send()}>
          📤 Envoyer
        </button>
        {msg ? <p role="status">{msg}</p> : null}
        <p class="hint">Sont joints : la version de l’appli, le modèle d’appareil, les réglages et les 60 derniers événements (écrans, notes entendues). Ni nom, ni photo, ni position.</p>
        {shown ? <textarea readOnly value={shown} style={{ minHeight: '200px', font: '0.85rem/1.4 monospace' }} /> : null}
      </div>
    </div>
  );
}
