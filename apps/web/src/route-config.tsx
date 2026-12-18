import React from 'react';
import Landing from './routes/Landing';
import GardenRoom from './routes/GardenRoom';
import HouseExtension from './routes/HouseExtension';
import Gallery from './routes/Gallery';
import About from './routes/About';
import Contact from './routes/Contact';
import Privacy from './routes/Privacy';
import Terms from './routes/Terms';
import CookiePolicy from './routes/CookiePolicy';
import HowWeBuild from './routes/HowWeBuild';
import { AppRoute } from './types/seo';
import NotFound from './routes/NotFound';
import { routesMetadata } from './routes-metadata';

/**
 * Component mapping for routes.
 * Keys correspond to the 'path' in routesMetadata.
 *
 * Exported read-only so that `src/test/routes/route-coverage.test.tsx` can
 * assert that every path listed in `routesMetadata` has an entry here; a
 * missing entry would otherwise fall back to `NotFound` silently and ship as
 * a 200 "not found" page.
 */
export const componentMap: Readonly<Record<string, React.ComponentType>> = {
  '/': Landing,
  '/garden-rooms': GardenRoom,
  /* Canonical plural URL — singular /house-extension is redirected in App.tsx */
  '/house-extensions': HouseExtension,
  '/gallery': Gallery,
  '/about': About,
  '/contact': Contact,
  '/privacy': Privacy,
  '/terms': Terms,
  '/cookie-policy': CookiePolicy,
  /* Served as a public route once routes-metadata.ts lists the path. */
  '/how-we-build': HowWeBuild,
  '*': NotFound,
};

/**
 * Central configuration for all public application routes.
 * Composed by merging static metadata with actual React components.
 * Used by the client-side router and server-side static generation.
 */
export const routes: AppRoute[] = routesMetadata.map((meta) => {
  const Component = componentMap[meta.path];
  
  if (!Component) {
    console.warn(`No component found for path: ${meta.path}`);
  }

  return {
    ...meta,
    component: Component || NotFound,
  };
});
