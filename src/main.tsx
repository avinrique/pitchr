import { lazy, StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';

const Classic = lazy(() => import('./classic'));
const FoundingApp = lazy(() => import('./foundingEntry'));

const isClassic = () => window.location.hash.startsWith('#/classic');

function Root() {
  const [classic, setClassic] = useState(isClassic);
  useEffect(() => {
    const onHash = () => {
      // The two games use different global styles, so switching reloads the page.
      if (isClassic() !== classic) window.location.reload();
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [classic]);
  useEffect(() => { document.title = classic ? 'Pitch Roulette: Angel Investor Academy' : 'Founding Sharks'; setClassic(classic); }, [classic]);
  return <Suspense fallback={null}>{classic ? <Classic /> : <FoundingApp />}</Suspense>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><MotionConfig reducedMotion="user"><Root /></MotionConfig></StrictMode>,
);
