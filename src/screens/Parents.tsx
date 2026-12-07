// Espace parents (on y entre en maintenant le bouton) : enfants, bilan, micro et voix, sauvegarde, signalement, mentions légales.
import { APP_VERSION } from '../core/version';
import { useEffect, useRef, useState } from 'preact/hooks';
import {
  AVATARS,
  Backup as BackupFile,
  addProfile,
  bonusStickers,
  exportAll,
  importAll,
  removeProfile,
  resetProgress,
  setSettings,
  stickers,
  switchProfile,
  today,
  useStore
} from '../core/progress';
import { Report } from './Report';
import { go } from '../ui/bits';
import { canSpeak, speak } from '../core/speak';
import { MIC_MESSAGES, micGate, readNote, startMic, useMicLoop, useMicRelease, useMicState } from '../core/listen/mic';
import { nameOf } from '../core/music';
import { MORE_EXERCISES, STEPS } from '../content/steps';

/** Un bouton qu'il faut maintenir 1,5 s : l'enfant ne tombe pas dans les réglages par hasard. */
export function HoldButton({ onDone }: { onDone: () => void }) {
  const [p, setP] = useState(0);
  const timer = useRef(0);
  const startT = useRef(0);
  const stop = () => {
    clearInterval(timer.current);
    setP(0);
  };
  const begin = (e: Event) => {
    e.preventDefault();
    startT.current = performance.now();
    clearInterval(timer.current);
    timer.current = window.setInterval(() => {
      const x = (performance.now() - startT.current) / 1500;
      setP(Math.min(1, x));
      if (x >= 1) {
        stop();
        onDone();
      }
    }, 30);
  };
  useEffect(() => () => clearInterval(timer.current), []);
  return (
    <button class="btn small hold" onPointerDown={begin} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}>
      ⚙️ Parents <span class="hint">(maintenir)</span>
      <i style={{ width: `${p * 100}%` }} />
    </button>
  );
}

export function Parents() {
  const { settings, profile, profiles } = useStore();
  const [confirm, setConfirm] = useState<'' | 'reset' | 'remove'>('');
  const name = profile.name || 'cet enfant';
  return (
    <div class="page" style={{ maxWidth: '760px' }}>
      <div class="top">
        <button class="btn round" aria-label="Retour" onClick={() => go('#/')}>
          ←
        </button>
        <h1>Espace parents</h1>
      </div>
      <div class="stack">
        <div class="card form">
          <h3>Enfants</h3>
          <div class="kids">
            {profiles.map((p) => (
              <div key={p.id} class="kid-row">
                <span class="who-avatar" aria-hidden="true">
                  {p.avatar}
                </span>
                <b>{p.name || 'Sans prénom'}</b>
                {p.id === profile.id ? (
                  <span class="tag ecran">en cours</span>
                ) : (
                  <button class="btn small" onClick={() => switchProfile(p.id)}>
                    Choisir
                  </button>
                )}
              </div>
            ))}
          </div>
          <button
            class="btn small"
            style={{ justifySelf: 'start' }}
            onClick={() => {
              switchProfile(addProfile({}));
              setConfirm('');
            }}
          >
            ➕ Ajouter un enfant
          </button>

          <div class="field">
            <label for="name">Prénom</label>
            <input id="name" type="text" value={settings.name} maxLength={20} autocomplete="off" onInput={(e) => setSettings({ name: (e.target as HTMLInputElement).value })} />
          </div>
          <div class="field">
            <label for="age">Âge</label>
            <select id="age" value={String(settings.age)} onChange={(e) => setSettings({ age: Number((e.target as HTMLSelectElement).value) })}>
              <option value="0">Pas indiqué</option>
              {[4, 5, 6, 7, 8, 9, 10, 11, 12].map((a) => (
                <option key={a} value={String(a)}>
                  {a} ans
                </option>
              ))}
            </select>
          </div>
          <div class="field">
            <span class="label">Son animal</span>
            <div class="avatars">
              {AVATARS.map((a) => (
                <button key={a} aria-pressed={settings.avatar === a} aria-label={`Choisir ${a}`} onClick={() => setSettings({ avatar: a })}>
                  {a}
                </button>
              ))}
            </div>
          </div>
          <div class="field">
            <span class="label">Objectif du jour</span>
            <div class="seg">
              {[2, 3, 5].map((n) => (
                <button key={n} class="btn small" aria-pressed={settings.daily === n} onClick={() => setSettings({ daily: n })}>
                  {n} exercices
                </button>
              ))}
            </div>
          </div>
          <div class="field">
            <span class="label">Rappel de pause</span>
            <div class="seg">
              {[10, 15, 20, 0].map((n) => (
                <button key={n} class="btn small" aria-pressed={settings.session === n} onClick={() => setSettings({ session: n })}>
                  {n ? `après ${n} min` : 'Pas de rappel'}
                </button>
              ))}
            </div>
            <p class="hint">À la fin de l’exercice en cours (jamais au milieu), Croche propose d’arrêter et donne un défi à faire au piano sans l’écran. L’enfant peut continuer.</p>
          </div>
          {profiles.length > 1 ? (
            confirm === 'remove' ? (
              <div class="row" style={{ flexWrap: 'wrap' }}>
                <span>Supprimer {name} et toute sa progression ?</span>
                <button
                  class="btn small no"
                  onClick={() => {
                    removeProfile(profile.id);
                    setConfirm('');
                  }}
                >
                  Oui, supprimer
                </button>
                <button class="btn small" onClick={() => setConfirm('')}>
                  Non
                </button>
              </div>
            ) : (
              <button class="btn small ghost" style={{ justifySelf: 'start' }} onClick={() => setConfirm('remove')}>
                Supprimer {name}…
              </button>
            )
          ) : null}
        </div>

        <Report />

        <div class="card form">
          <h3>Sur cet iPad</h3>
          <div class="field">
            <span class="label">Écoute au piano</span>
            <div class="seg">
              <button class="btn small" aria-pressed={settings.listen === 'micro'} onClick={() => setSettings({ listen: 'micro' })}>
                🎤 Micro
              </button>
              <button class="btn small" aria-pressed={settings.listen === 'sans'} onClick={() => setSettings({ listen: 'sans' })}>
                ✋ Sans micro
              </button>
            </div>
            <p class="hint">Micro : l’iPad entend les notes et avance seul. Sans micro : un adulte valide chaque réponse.</p>
          </div>
          <div class="field">
            <span class="label">Lire les consignes à voix haute</span>
            <div class="seg">
              <button class="btn small" aria-pressed={settings.voice} onClick={() => setSettings({ voice: true })}>
                🔊 Oui
              </button>
              <button class="btn small" aria-pressed={!settings.voice} onClick={() => setSettings({ voice: false })}>
                Non
              </button>
              {canSpeak() ? (
                <button class="btn small ghost" onClick={() => speak('Bonjour ! Joue la note qui brille.')}>
                  Essayer la voix
                </button>
              ) : null}
            </div>
            <p class="hint">Le bouton 🔊 à côté de chaque consigne marche dans tous les cas.</p>
          </div>
        </div>

        <MicTest />

        <Backup />

        <div class="card links">
          <button class="btn small" style={{ justifySelf: 'start' }} onClick={() => go('#/test-son')}>
            🔧 Test du son et du micro (2 min)
          </button>
          <button class="btn small" style={{ justifySelf: 'start' }} onClick={() => go('#/signaler')}>
            🛟 Signaler un problème
          </button>
          <button class="btn small" style={{ justifySelf: 'start' }} onClick={() => go('#/mentions')}>
            ⚖️ Mentions légales et crédits
          </button>
          {confirm === 'reset' ? (
            <div class="row" style={{ flexWrap: 'wrap' }}>
              <span>Effacer les étoiles et leçons de {name} ?</span>
              <button
                class="btn small no"
                onClick={() => {
                  resetProgress();
                  setConfirm('');
                }}
              >
                Oui, effacer
              </button>
              <button class="btn small" onClick={() => setConfirm('')}>
                Non
              </button>
            </div>
          ) : (
            <button class="btn small ghost" style={{ justifySelf: 'start' }} onClick={() => setConfirm('reset')}>
              Recommencer à zéro pour {name}…
            </button>
          )}
        </div>
        <p class="version">Version {APP_VERSION}</p>
      </div>
    </div>
  );
}

/** Sauvegarde : un fichier avec la progression de tous les enfants (changer d'iPad, ne rien perdre). */
function Backup() {
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ data: unknown; date: string; kids: number } | null>(null);
  const [msg, setMsg] = useState('');

  const saveCopy = async () => {
    const name = `piano-decouverte-${today()}.json`;
    const file = new File([JSON.stringify(exportAll())], name, { type: 'application/json' });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    try {
      if (nav.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Sauvegarde Piano découverte' });
        setMsg('Copie enregistrée.');
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    setMsg('Copie téléchargée.');
  };

  const pick = async (f: File | undefined) => {
    setMsg('');
    if (!f) return;
    try {
      const data = JSON.parse(await f.text()) as Partial<BackupFile>;
      if (data.app !== 'piano-decouverte' || !data.profiles?.list?.length) throw new Error('pas une sauvegarde');
      setPending({ data, date: data.date ? new Date(data.date).toLocaleDateString('fr-FR') : '?', kids: data.profiles.list.length });
    } catch {
      setMsg('Ce fichier n’est pas une sauvegarde de Piano découverte.');
    }
  };

  return (
    <div class="card form">
      <h3>Sauvegarde</h3>
      <p class="hint">La progression reste sur cet iPad. Une copie permet de la retrouver sur un autre appareil, ou après avoir effacé Safari.</p>
      <div class="row" style={{ flexWrap: 'wrap' }}>
        <button class="btn small" onClick={() => void saveCopy()}>
          💾 Enregistrer une copie
        </button>
        <button class="btn small" onClick={() => input.current?.click()}>
          📂 Reprendre une copie
        </button>
        <input ref={input} type="file" accept=".json,application/json" hidden onChange={(e) => void pick((e.target as HTMLInputElement).files?.[0])} />
      </div>
      {pending ? (
        <div class="row" style={{ flexWrap: 'wrap' }}>
          <span>
            Copie du {pending.date} ({pending.kids} enfant{pending.kids > 1 ? 's' : ''}). Elle remplacera tout ce qui est sur cet iPad.
          </span>
          <button
            class="btn small no"
            onClick={() => {
              const n = importAll(pending.data);
              setPending(null);
              setMsg(n ? 'Copie reprise.' : 'Ce fichier n’a pas pu être repris.');
              if (input.current) input.current.value = '';
            }}
          >
            Remplacer
          </button>
          <button class="btn small" onClick={() => setPending(null)}>
            Annuler
          </button>
        </div>
      ) : null}
      {msg ? <p role="status">{msg}</p> : null}
    </div>
  );
}

/** Tester le micro : niveau et note entendue. */
function MicTest() {
  const mic = useMicState();
  const [lvl, setLvl] = useState(0);
  const [note, setNote] = useState<string>('');
  useMicRelease();
  useMicLoop(mic === 'on', () => {
    const r = readNote();
    if (!r) return;
    setLvl(Math.min(1, r.level / (micGate() * 8)));
    if (r.pitch && r.pitch.clarity > 0.85) setNote(nameOf(Math.round(r.pitch.midi)));
  }, 80);
  return (
    <div class="card stack">
      <h3>Tester le micro</h3>
      {mic === 'on' ? (
        <>
          <div class="level" aria-label="Niveau du micro">
            <i style={{ width: `${lvl * 100}%` }} />
          </div>
          <p>
            Note entendue : <b style={{ fontSize: '1.4rem' }}>{note || '—'}</b>
          </p>
          <p class="hint">Joue quelques notes au piano : le nom doit s’afficher. Si rien ne s’affiche, rapproche l’iPad ou joue plus fort.</p>
        </>
      ) : (
        <>
          {mic !== 'off' ? <p class="hint">{MIC_MESSAGES[mic]}</p> : null}
          <button class="btn small" style={{ justifySelf: 'start' }} onClick={() => void startMic()}>
            🎤 Démarrer le test
          </button>
        </>
      )}
    </div>
  );
}

export function Stickers() {
  const { progress } = useStore();
  const got = stickers(progress);
  const bonus = bonusStickers(progress);
  return (
    <div class="page">
      <div class="top">
        <button class="btn round" aria-label="Retour" onClick={() => go('#/')}>
          ←
        </button>
        <h1>Mes autocollants</h1>
        <span class="pill">
          {got.length} / {STEPS.length}
        </span>
      </div>
      <p style={{ marginBottom: '16px' }}>Finis une étape pour gagner son autocollant.</p>
      <div class="sticker-book">
        {STEPS.map((s) => {
          const has = got.includes(s.sticker);
          return (
            <button key={s.id} class={'sticker-slot' + (has ? '' : ' empty')} style={{ border: 0 }} onClick={() => go(`#/etape/${s.id}`)}>
              <span>{s.sticker}</span>
              {s.title}
            </button>
          );
        })}
      </div>
      <h2 style={{ margin: '26px 0 6px' }}>
        Autocollants spéciaux <span class="pill">{bonus.length} / {MORE_EXERCISES.length}</span>
      </h2>
      <p style={{ marginBottom: '16px' }}>Réussis un défi ou une chanson bonus (« Pour aller plus loin ») pour les gagner.</p>
      <div class="sticker-book">
        {MORE_EXERCISES.map((e) => {
          const has = bonus.includes(e.bonus!);
          return (
            <button key={e.id} class={'sticker-slot' + (has ? '' : ' empty')} style={{ border: 0 }} onClick={() => go(`#/exercice/${e.id}`)}>
              <span>{e.bonus}</span>
              {e.title}
            </button>
          );
        })}
      </div>
    </div>
  );
}
