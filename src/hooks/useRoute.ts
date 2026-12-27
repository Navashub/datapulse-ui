import { useCallback, useEffect, useState, type MouseEvent } from 'react';

export type Route = 'landing' | 'app';

const routeOf = (path: string): Route => (/^\/app\/?$/.test(path) ? 'app' : 'landing');

/** Keeps the query string, so ?api=… still applies after moving between pages. */
export const hrefFor = (route: Route) => (route === 'app' ? '/app' : '/') + window.location.search;

const CHANGE = 'datapulse:route';

/** The site has two pages: the landing page at / and the app at /app. */
export function useRoute(): Route {
  const [route, setRoute] = useState(() => routeOf(window.location.pathname));
  useEffect(() => {
    const update = () => setRoute(routeOf(window.location.pathname));
    window.addEventListener('popstate', update);
    window.addEventListener(CHANGE, update);
    return () => {
      window.removeEventListener('popstate', update);
      window.removeEventListener(CHANGE, update);
    };
  }, []);
  return route;
}

/** Props for a real link that changes page without a reload. New-tab clicks work as usual. */
export function useRouteLink(route: Route) {
  const onClick = useCallback(
    (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      window.history.pushState(null, '', hrefFor(route));
      window.dispatchEvent(new Event(CHANGE));
      window.scrollTo(0, 0);
    },
    [route],
  );
  return { href: hrefFor(route), onClick };
}
