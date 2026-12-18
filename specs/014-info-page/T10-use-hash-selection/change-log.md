# Change log: T10 `useHashSelection`

## [2026-12-18T17:00:36+00:00] - feat(ui): add the hash selection hook for linkable parts and layers

**Outcome sought:** `LayerExplorer/useHashSelection.ts`. Options: `parts`, `defaultPartId`. Result: `activePartId`,
`selectPart(id)`, `initialLayerId`. Reads `window.location.hash` once on mount as untrusted input, narrows it
against known part and layer ids, writes the part id back with `history.replaceState`. Safe when `window` is
undefined (prerender).
**Sources:** `specs/014-info-page/plan.md`, section "3.3 New hooks", useHashSelection, and section "3.2 New
components", LayerExplorer (hash bullet); `specs/014-info-page/implementation-script.md`, section "Typing rules"
(`unknown` for `window.location.hash`, narrowed by a type guard).

### Red
- Test: `packages/ui/src/components/LayerExplorer/useHashSelection.test.tsx` - all 13 tests
- Failure seen: `Error: Failed to import test file .../useHashSelection.test.tsx` / `TypeError: Failed to fetch
  dynamically imported module` (the hook did not exist)

### Green
- Files changed: `packages/ui/src/components/LayerExplorer/useHashSelection.ts` (new: `UseHashSelectionOptions`,
  `UseHashSelectionResult`, `HashTarget`, pure `resolveHashTarget(hash: unknown, parts)` and the hook);
  `useHashSelection.test.tsx` (new: part hash, layer hash, six bad hashes incl. `#<script>`, `#`, empty, unknown,
  malformed percent-encoding and upper case; `selectPart` keeps the query and the history length; unknown ids
  ignored; `renderToString` output is the default part; `resolveHashTarget` on non-strings and without '#');
  `packages/ui/src/index.ts` (exports); `packages/ui/vite.config.ts` (unit project pre-bundles
  `react-dom/server`); `specs/014-info-page/implementation-script.md` (T10 box ticked); this change log
- Passing run: `npx vitest run --project unit src/components/LayerExplorer/useHashSelection.test.tsx` (in
  `packages/ui`) -> `Tests  13 passed (13)`, also with the optimiser cache deleted

### Checks
- `pnpm --filter @modular-house/ui lint` -> exit 0; `pnpm --filter @modular-house/ui typecheck` -> exit 0
- `pnpm --filter @modular-house/ui test`:
  - `Test Files  55 passed (55)`
  - `Tests  289 passed | 1 skipped (290)`

### Deviations
- `packages/ui/vite.config.ts` is outside the task's file: the first run of the server-render test failed with
  "Invalid hook call" because Vite discovered `react-dom/server` mid-run and reloaded with a second React copy.
  Adding it to the unit project's `optimizeDeps.include` makes the test deterministic on a cold cache.
- The plan says the hook "scrolls to" a layer; the task returns `initialLayerId` instead, and the scroll is left to
  the explorer (task T13), which owns the list elements.
- `selectPart` ignores ids that are not known parts, and the result also exports `resolveHashTarget` and
  `HashTarget` for the explorer and tests.
- Accepted ids are lower-case letters, digits and hyphens and must match exactly, so `#WALL` falls back to the default.

### Open for the owner
- none
