// « Qui joue ? » : chaque enfant a son chemin, ses étoiles et ses autocollants.
import { switchProfile, useStore } from '../core/progress';
import { go } from '../ui/bits';
import { Mascot } from '../ui/Mascot';

export function Who() {
  const { profiles, profile } = useStore();
  return (
    <div class="page" style={{ maxWidth: '820px' }}>
      <div class="hello" style={{ marginBottom: '22px' }}>
        <Mascot mood="hello" />
        <div class="bubble">Qui joue aujourd’hui ?</div>
      </div>
      <div class="who">
        {profiles.map((p) => (
          <button
            key={p.id}
            class={'who-kid' + (p.id === profile.id ? ' current' : '')}
            onClick={() => {
              switchProfile(p.id);
              go('#/');
            }}
          >
            <span class="who-avatar" aria-hidden="true">
              {p.avatar}
            </span>
            <b>{p.name || 'Sans prénom'}</b>
          </button>
        ))}
      </div>
      <p class="hint" style={{ marginTop: '18px' }}>
        Pour ajouter un enfant : Espace parents.
      </p>
    </div>
  );
}
