// Navigation par l'adresse (#/…) : accueil, étape, leçon, exercice, autocollants, parents.
import { useEffect, useState } from 'preact/hooks';
import { Home } from './screens/Home';
import { StepView } from './screens/StepView';
import { LessonView } from './screens/Lesson';
import { ExerciseView } from './screens/Exercise';
import { Parents, Stickers } from './screens/Parents';
import { Who } from './screens/Who';
import { Revision } from './screens/Revision';
import { Signal } from './screens/Signal';
import { Legal } from './screens/Legal';
import { SoundTest } from './screens/SoundTest';
import { getProfiles } from './core/progress';

// Plusieurs enfants sur l'iPad : à l'ouverture, on demande qui joue.
if (getProfiles().length > 1 && /^#?\/?$/.test(location.hash)) location.hash = '#/qui';

const route = () => location.hash.replace(/^#\/?/, '').split('/');

export function App() {
  const [r, setR] = useState(route());
  useEffect(() => {
    const f = () => {
      setR(route());
      window.scrollTo(0, 0);
    };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  const [page, arg] = r;
  switch (page) {
    case 'etape':
      return <StepView key={arg} id={Number(arg)} />;
    case 'lecon':
      return <LessonView key={arg} id={arg} />;
    case 'exercice':
      return <ExerciseView key={arg} id={arg} />;
    case 'autocollants':
      return <Stickers />;
    case 'parents':
      return <Parents />;
    case 'qui':
      return <Who />;
    case 'revision':
      return <Revision />;
    case 'signaler':
      return <Signal />;
    case 'mentions':
      return <Legal />;
    case 'test-son':
      return <SoundTest />;
    default:
      return <Home />;
  }
}
