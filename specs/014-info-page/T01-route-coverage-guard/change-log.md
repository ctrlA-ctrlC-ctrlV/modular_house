# Change log: T01 Every listed route has a component

## [2026-12-18T14:09:15+00:00] - test(web): guard that every listed route path has a page component

**Outcome sought:** a test that compares `routesMetadata` paths (apart from `*`) with the keys of
`componentMap` in `apps/web/src/route-config.tsx`, so a page that is listed but not mapped can no longer
ship as a 200 "not found" page.
**Sources:** `specs/014-info-page/plan.md`, section "6. Testing", "Route" bullet;
`specs/014-info-page/fixing_old_bugs/codebase-questions.md`, "Q13. What does adding a public page
involve?" ("Main risk"); `specs/014-info-page/fixing_old_bugs/agent-implementation-prompt.md`, section
"Worklist", "Batch D: the info page", task D1; `specs/014-info-page/implementation-script.md`, task T01.

### Red
- Test: `apps/web/src/test/routes/route-coverage.test.tsx` - `route coverage > exports the component map
  used to resolve routes` (and the two map comparisons, which failed for the same reason)
- Failure seen: `AssertionError: expected 'undefined' to be 'object' // Object.is equality` (the map was
  module-private, so the import resolved to `undefined`)

### Green
- Files changed: `apps/web/src/route-config.tsx` (`componentMap` exported, typed
  `Readonly<Record<string, React.ComponentType>>`, with a comment naming the guard test);
  `apps/web/src/test/routes/route-coverage.test.tsx` (new guard test with a pure
  `findUnmappedRoutePaths` helper and a self-test that removes one entry from a copy of the map and
  expects that path by name)
- Passing run: `pnpm --filter @modular-house/web test:run -- src/test/routes/route-coverage.test.tsx` ->
  `Tests  4 passed (4)`

### Checks
- `pnpm --filter @modular-house/web typecheck` -> exit 0 (both tsconfigs)
- `pnpm --filter @modular-house/web lint` -> exit 0
- `pnpm --filter @modular-house/web test:run` -> `Test Files 69 passed (69)`, `Tests 584 passed (584)`

### Deviations
- The only change to production code is the `export` keyword (and `Readonly`) on `componentMap`; the
  comparison helper lives in the test, so `route-config.tsx` gains no new runtime logic.

### Open for the owner
- none
