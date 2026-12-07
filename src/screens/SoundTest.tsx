// Test du son et du micro, à faire sur l'iPad : la même phrase entendue 3 fois (son seul, micro ouvert, micro coupé).
// Le testeur dit si c'est propre ; le résultat part avec les détails techniques (fréquences, état du son).
import { useState } from 'preact/hooks';
import { audio, playRow, stopAll } from '../core/sound';
import { playChord, now, audioInfo } from '../core/audio/engine';
import { micLevel, startMic, stopMic, useMicRelease } from '../core/listen/mic';
import { logEvent } from '../core/journal';
import { go } from '../ui/bits';
import { infos, shareReport } from './Signal';

type Verdict = 'propre' | 'abîmé' | 'trop faible';
const STEPS = [
  { id: 'seul', title: '1. Son seul', say: 'Le micro est fermé. Écoute bien la petite phrase.', button: '▶ Écouter' },
  { id: 'micro', title: '2. Son avec le micro ouvert', say: 'Le micro s’ouvre (autorise-le si l’iPad le demande), puis la même phrase.', button: '🎤 Ouvrir le micro et écouter' },
  { id: 'après', title: '3. Après avoir fermé le micro', say: 'Le micro se ferme, puis la même phrase.', button: '▶ Fermer le micro et écouter' }
] as const;

/** La phrase de test : une gamme qui monte et descend, puis un accord (≈ 3 s). */
function phrase() {
  playRow([60, 62, 64, 65, 67, 69, 71, 72, 67, 64], 0.2, 0.22, 0.55);
  playChord([48, 60, 64, 67, 72], now() + 2.2, 1.2, 0.5, 0.02);
}

export function SoundTest() {
  const [i, setI] = useState(0);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Record<string, Verdict>>({});
  const [msg, setMsg] = useState('');
  useMicRelease();
  const step = STEPS[i];
  const done = i >= STEPS.length;

  const play = async () => {
    setBusy(true);
    audio();
    stopAll();
    if (step.id === 'micro') {
      await startMic();
      await new Promise((r) => setTimeout(r, 1500));
    }
    if (step.id === 'après') {
      stopMic();
      await new Promise((r) => setTimeout(r, 700));
      audio();
    }
    const a = audioInfo();
    logEvent(`test son ${step.id} : contexte ${a.rate} Hz, ${a.state}, session ${a.session}`);
    phrase();
    setTimeout(() => {
      setBusy(false);
      setReady(true);
    }, 3600);
  };
  const rate = (v: Verdict) => {
    const r = { ...res, [step.id]: v };
    setRes(r);
    logEvent(`test son ${step.id} : ${v}`);
    setReady(false);
    setI(i + 1);
  };
  const summary = STEPS.map((s) => `${s.title} : ${res[s.id] ?? '—'}`).join('\n');
  const send = async () => {
    const lvl = micLevel();
    const r = await shareReport(infos(`Test du son et du micro\n${summary}\n(amplification micro ×${Math.round(lvl.gain)})`));
    if (r) setMsg(r.msg + (r.shown ? '\n\n' + r.shown : ''));
  };

  return (
    <div class="page" style={{ maxWidth: '720px' }}>
      <div class="top">
        <button class="btn round" aria-label="Retour" onClick={() => go('#/parents')}>
          ←
        </button>
        <h1>Test du son et du micro</h1>
      </div>
      <div class="card stack">
        <p class="hint">2 minutes, sur l’iPad, volume moyen, sans écouteurs. La même phrase est jouée 3 fois : dis à chaque fois si elle est propre.</p>
        {done ? (
          <>
            <h3>Résultat</h3>
            <pre style={{ whiteSpace: 'pre-wrap', font: 'inherit', margin: 0 }}>{summary}</pre>
            <button class="btn go" onClick={() => void send()}>
              📤 Envoyer le résultat
            </button>
            <button
              class="btn small"
              style={{ justifySelf: 'start' }}
              onClick={() => {
                setRes({});
                setI(0);
                setMsg('');
              }}
            >
              🔁 Refaire le test
            </button>
            {msg ? <p role="status" style={{ whiteSpace: 'pre-wrap' }}>{msg}</p> : null}
          </>
        ) : (
          <>
            <h3>{step.title}</h3>
            <p>{step.say}</p>
            <button class="btn go" disabled={busy} onClick={() => void play()}>
              {busy ? '♪ …' : step.button}
            </button>
            {ready ? (
              <div class="answers" style={{ justifyContent: 'flex-start' }}>
                <button class="btn ok small" onClick={() => rate('propre')}>
                  👍 Propre
                </button>
                <button class="btn no small" onClick={() => rate('abîmé')}>
                  👎 Craque, hache ou bégaie
                </button>
                <button class="btn small" onClick={() => rate('trop faible')}>
                  🔉 Trop faible
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
