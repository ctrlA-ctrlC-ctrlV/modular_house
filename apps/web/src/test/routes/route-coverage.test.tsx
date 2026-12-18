/**
 * route-coverage.test.tsx
 *
 * Guard test: every public route listed in `routesMetadata` must have a page
 * component registered in `componentMap` (`apps/web/src/route-config.tsx`).
 *
 * Purpose
 * -------
 * `route-config.tsx` resolves each metadata entry to a component and falls back
 * to `NotFound` when the lookup misses. That fallback is silent at build time:
 * the prerender step still emits an HTML file with HTTP status 200, so a page
 * that is listed in the metadata (and therefore in the sitemap) but never
 * mapped would ship as a "not found" page that search engines index as a real
 * page. This suite turns that silent fallback into a failing test.
 *
 * Sources
 * -------
 * - specs/014-info-page/plan.md, section "6. Testing", "Route" bullet.
 * - specs/014-info-page/fixing_old_bugs/codebase-questions.md, "Q13. What does
 *   adding a public page involve?" ("Main risk").
 * - specs/014-info-page/fixing_old_bugs/agent-implementation-prompt.md,
 *   section "Worklist", "Batch D: the info page", task D1.
 * - specs/014-info-page/implementation-script.md, section "Worklist", task T01.
 *
 * Structure
 * ---------
 * 1. `findUnmappedRoutePaths` - a pure comparison between a list of route
 *    paths and a component map. The catch-all path `*` is excluded because it
 *    is the fallback itself, not a page.
 * 2. The live check against the real `routesMetadata` and `componentMap`.
 * 3. A self-test proving the guard can fail: one entry is removed from a copy
 *    of the map (the production map is never modified) and the missing path
 *    must be reported by name.
 */
import { describe, it, expect } from 'vitest';
import type { ComponentType } from 'react';
import { componentMap } from '../../route-config';
import { routesMetadata } from '../../routes-metadata';

/* =============================================================================
   SECTION 1: COMPARISON HELPER
   ============================================================================= */

/** Path of the catch-all route; it is the fallback page, not a listed page. */
const CATCH_ALL_PATH = '*';

/**
 * Returns every path from `paths` (apart from the catch-all) that has no entry
 * in `map`, in the order the paths were given.
 *
 * @param paths - Route paths as listed in the route metadata.
 * @param map - Component lookup keyed by route path.
 * @returns The unmapped paths; an empty array when every path is covered.
 */
function findUnmappedRoutePaths(
  paths: ReadonlyArray<string>,
  map: Readonly<Record<string, ComponentType>>,
): string[] {
  return paths.filter(
    (path) => path !== CATCH_ALL_PATH && !Object.prototype.hasOwnProperty.call(map, path),
  );
}

/** Route paths taken from the single source of route metadata. */
const LISTED_PATHS: ReadonlyArray<string> = routesMetadata.map((meta) => meta.path);

/* =============================================================================
   SECTION 2: LIVE CHECK
   ============================================================================= */

describe('route coverage', () => {
  it('exports the component map used to resolve routes', () => {
    expect(typeof componentMap).toBe('object');
    expect(componentMap).not.toBeNull();
  });

  it('maps every path listed in routesMetadata to a component', () => {
    expect(findUnmappedRoutePaths(LISTED_PATHS, componentMap)).toEqual([]);
  });

  /* ===========================================================================
     SECTION 3: SELF-TEST OF THE GUARD
     =========================================================================== */

  it('reports a listed path by name when its component entry is missing', () => {
    // The first listed path other than the catch-all is removed from a
    // shallow copy, so the production map stays untouched.
    const removedPath = LISTED_PATHS.find((path) => path !== CATCH_ALL_PATH);
    expect(removedPath).toBeDefined();
    if (removedPath === undefined) return;

    const incompleteMap: Record<string, ComponentType> = { ...componentMap };
    delete incompleteMap[removedPath];

    expect(findUnmappedRoutePaths(LISTED_PATHS, incompleteMap)).toEqual([removedPath]);
  });

  it('ignores the catch-all path even when the map has no entry for it', () => {
    const mapWithoutCatchAll: Record<string, ComponentType> = { ...componentMap };
    delete mapWithoutCatchAll[CATCH_ALL_PATH];

    expect(findUnmappedRoutePaths([CATCH_ALL_PATH], mapWithoutCatchAll)).toEqual([]);
  });
});
