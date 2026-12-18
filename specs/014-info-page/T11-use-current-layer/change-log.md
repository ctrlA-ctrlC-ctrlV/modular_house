# Change log: T11 `useCurrentLayer`

## [2026-12-18T17:12:08+00:00] - feat(ui): add the current layer hook driven by an injectable observer

**Outcome sought:** `LayerExplorer/useCurrentLayer.ts`. Options: `layerIds`, `panelRef`, optional `createObserver`
(defaults to `IntersectionObserver`). Root margin is the bottom edge of the sticky panel. Current layer is the last
one whose heading has passed that edge; at the end of the list the last layer is current; with nothing passed, the
first. Result `{ currentLayerId, index }`. Observers disconnect on unmount and when `layerIds` change.
**Sources:** `specs/014-info-page/plan.md`, section "3.3 New hooks", useCurrentLayer;
`specs/014-info-page/implementation-script.md`, section "Typing rules" (hook options and result interfaces).

### Red
- Test: `packages/ui/src/components/LayerExplorer/useCurrentLayer.test.tsx` - all 9 tests
- Failure seen: `Error: Failed to import test file .../useCurrentLayer.test.tsx` / `TypeError: Failed to fetch
  dynamically imported module` (the hook did not exist)

### Green
- Files changed: `packages/ui/src/components/LayerExplorer/useCurrentLayer.ts` (new: `LayerObserverEntry`,
  `LayerObserverCallback`, `LayerObserver`, `LayerObserverOptions`, `CreateLayerObserver`,
  `UseCurrentLayerOptions`, `UseCurrentLayerResult`, `createIntersectionObserver` and the hook);
  `useCurrentLayer.test.tsx` (new: eight fake-observer cases - first layer when nothing passed, last passed heading
  incl. scrolling back, end-of-list rule on and off, root margin `-364px` from a sticky panel at top 64px and 300px
  high plus the observed targets, reset and re-observe on new ids, same ids in a new array keep the observer,
  disconnect on unmount, empty list; one real `IntersectionObserver` case in Chromium at 800x600 scrolled so the
  third heading is above the edge); `packages/ui/src/index.ts` (exports); `specs/014-info-page/implementation-script.md`
  (T11 box ticked); this change log
- Passing run: `npx vitest run --project unit src/components/LayerExplorer/useCurrentLayer.test.tsx` (in
  `packages/ui`) -> `Tests  9 passed (9)`

### Checks
- `pnpm --filter @modular-house/ui lint` -> exit 0; `pnpm --filter @modular-house/ui typecheck` -> exit 0
- `pnpm --filter @modular-house/ui test`:
  - `Test Files  56 passed (56)`
  - `Tests  298 passed | 1 skipped (299)`

### Deviations
- The plan signature is positional (`useCurrentLayer(layerIds, panelRef)`); the task's options object is followed.
- "End of the list" is made concrete as: the last card is entirely inside the area below the panel edge
  (intersection ratio 1). The observer therefore watches every heading plus the last card.
- The edge is the panel's computed sticky `top` plus its height, measured when the observer is created; a later
  change of panel height keeps the old root margin until the ids change (recorded in the file header). Task T12
  measures the panel height and can feed a resize into this if needed.
- The observer options are typed by an own `LayerObserverOptions` interface (a subset of
  `IntersectionObserverInit`), because ESLint's `no-undef` rejects the DOM type name in this package.
- An empty list returns `{ currentLayerId: null, index: -1 }`.

### Open for the owner
- none
