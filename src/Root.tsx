import { lazy, Suspense, useEffect } from 'react';
import { Landing } from './components/landing/Landing';
import { useRoute } from './hooks/useRoute';

const loadApp = () => import('./App');
const App = lazy(loadApp);

/** Shows the landing page at / and the app at /app. */
export function Root() {
  const route = useRoute();

  // Fetch the app while people read, so opening it is instant
  useEffect(() => void loadApp(), []);

  return route === 'app' ? (
    <Suspense fallback={null}>
      <App />
    </Suspense>
  ) : (
    <Landing />
  );
}
