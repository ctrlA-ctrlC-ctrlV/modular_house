# Review log: T01 Every listed route has a component

## 2026-12-18 - T01 (baseline: ac59506, reviewed: 79eb73b)

T01 - PASS-WITH-NITS - guard passes on current code and names a missing path; minor reference and log-accuracy nits

**Done when, line by line:**
- [x] The test passes on the current code - `pnpm --filter @modular-house/web test:run -- src/test/routes/route-coverage.test.tsx`
  -> `src/test/routes/route-coverage.test.tsx (4 tests)` passed; whole run `Test Files 69 passed (69)`,
  `Tests 584 passed (584)`.
- [x] The failure case in the test shows the missing path by name -
  `apps/web/src/test/routes/route-coverage.test.tsx:83-94` removes one listed path from a shallow copy of
  `componentMap` and asserts `toEqual([removedPath])`. With the baseline `route-config.tsx` restored, the
  runner reported `expected [ '/', '/garden-rooms', …(7) ] to deeply equal [ '/garden-rooms' ]`, which shows
  the assertion works on path names. Extra check by the reviewer: with `'/garden-rooms': GardenRoom` deleted
  from the HEAD `route-config.tsx`, the live check failed with
  `AssertionError: expected [ '/garden-rooms' ] to deeply equal []` (`+ "/garden-rooms"`), so a real
  missing entry is reported by name.
- [x] Proof of failure does not edit `route-config.tsx` - the self-test works on a copy
  (`route-coverage.test.tsx:90-91`); the production map is only made `export` and `Readonly`.

**Re-run by the reviewer:**
- `pnpm --filter @modular-house/web test:run -- src/test/routes/route-coverage.test.tsx` -> 69 files / 584
  tests passed (the `--` argument does not narrow the run; see finding 3).
- Revert check: `git show ac59506:apps/web/src/route-config.tsx > apps/web/src/route-config.tsx`, then
  `npx vitest run src/test/routes/route-coverage.test.tsx` (in `apps/web`) -> `Tests 3 failed | 1 passed (4)`
  (`expected 'undefined' to be 'object'`, `Cannot convert undefined or null to object`, and the name-check
  failure quoted above). Restored with `git checkout -- apps/web/src/route-config.tsx`; working tree clean.
- `pnpm --filter @modular-house/web typecheck` -> exit 0 (both tsconfigs).
- `pnpm --filter @modular-house/web lint` -> exit 0 (`--max-warnings 0`).

**Typing audit:** `any` found: none (`git diff ac59506 79eb73b | grep -nE "\bany\b|as unknown as|@ts-(ignore|expect-error)"`
returned no hits). No `as` casts and no non-null `!`. `unknown` uses: none. `componentMap` is typed
`Readonly<Record<string, React.ComponentType>>`; the test's copies are typed
`Record<string, ComponentType>` so that `delete` type-checks without casts. The `removedPath === undefined`
early return (`route-coverage.test.tsx:88`) narrows the type rather than asserting it, which is consistent
with "Typing rules".

**Comment audit:** The new file opens with a documentation header (purpose, sources, structure), and the
comment added to `route-config.tsx:18-22` explains why the map is exported. Both are in documentation style,
with no first-person or directive phrasing. Two reference nits follow under findings.

**Diff audit:** `git diff --name-only ac59506 79eb73b` lists 4 files: `apps/web/src/route-config.tsx`,
`apps/web/src/test/routes/route-coverage.test.tsx`,
`specs/014-info-page/T01-route-coverage-guard/change-log.md`,
`specs/014-info-page/implementation-script.md`. Each is named in the change log: no.
`implementation-script.md` appears only as a source, not as a changed file (the T01 checkbox was ticked);
see finding 4. Dependency or lockfile changes: none.

**Findings:**
1. `apps/web/src/test/routes/route-coverage.test.tsx:21` - nit. The reference
   `specs/014-info-page/implementation-script.md, task T01` gives no section. Fix: write
   `section "Worklist", task T01`. The header also omits the task's third source, which the change log does
   cite: `specs/014-info-page/fixing_old_bugs/agent-implementation-prompt.md`, task D1. Fix: add it.
2. `apps/web/src/test/routes/route-coverage.test.tsx:86` - nit. The self-test excludes `'/'` as well as the
   catch-all, but the comment on lines 84-85 mentions only the catch-all. Fix: add a short reason for
   skipping `'/'`, or drop the exclusion if it is not needed.
3. `specs/014-info-page/T01-route-coverage-guard/change-log.md` ("Green", "Passing run") - nit. The log
   records `Tests 4 passed (4)` for
   `pnpm --filter @modular-house/web test:run -- src/test/routes/route-coverage.test.tsx`. That command runs
   the whole suite (69 files / 584 tests), so the quoted summary line did not come from it. Fix: quote the
   per-file line, or record a command that runs only this file (for example `npx vitest run <file>` in
   `apps/web`).
4. `specs/014-info-page/T01-route-coverage-guard/change-log.md` ("Green", "Files changed") - nit.
   `specs/014-info-page/implementation-script.md` (T01 checkbox ticked) is changed in the commit but is not
   listed. Fix: add it to "Files changed".
