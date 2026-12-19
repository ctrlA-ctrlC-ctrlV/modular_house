# Change log: T01 Every listed route has a component

## [2026-12-18T14:19:35+00:00] - test(web): address the T01 review nits in the route coverage guard

**Outcome sought:** as below; this entry answers the PASS-WITH-NITS review (`review-log.md`, 2026-12-18).
**Sources:** `specs/014-info-page/T01-route-coverage-guard/review-log.md`, findings 1 to 4.

### Red
- Not applicable: comment and self-test tidy-up with no behaviour change.

### Green
- Files changed: `apps/web/src/test/routes/route-coverage.test.tsx` (header names the section "Worklist" of
  the implementation script and adds `fixing_old_bugs/agent-implementation-prompt.md`, task D1; the
  self-test no longer skips `'/'`, so it removes the first non-catch-all path, as its comment says);
  `specs/014-info-page/T01-route-coverage-guard/change-log.md` (this entry)
- Passing run: `npx vitest run src/test/routes/route-coverage.test.tsx` (in `apps/web`) -> `Tests  4 passed (4)`

### Checks
- `pnpm --filter @modular-house/web lint` and `typecheck` -> exit 0

### Deviations
- Correction to the entry below: its "Passing run" command, `pnpm --filter @modular-house/web test:run --
  <file>`, does not narrow the run (pnpm forwards `--`, so vitest treats the file as a raw argument) and
  ran the full suite; the 4-test file passed within it. The entry below also left out
  `specs/014-info-page/implementation-script.md` (T01 box ticked) from "Files changed".

### Open for the owner
- none

## [2026-12-18T14:09:30+00:00] - test(web): guard that every listed route path has a page component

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
