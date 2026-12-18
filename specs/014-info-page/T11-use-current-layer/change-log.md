# Change log: T11 `useCurrentLayer`

## [2026-12-18T17:26:29+00:00] - fix(ui): address the T11 re-review nits in the current layer hook

**Outcome sought:** as the first entry; this entry answers the PASS-WITH-NITS re-review (`review-log.md`, top entry,
2026-12-18).
**Sources:** `specs/014-info-page/T11-use-current-layer/review-log.md`, re-review findings 1 to 3.

### Red
- Test: `follows a panel that changes height after mount, on resize without scrolling` (finding 1) and `on unmount
  disconnects, removes its own listeners and cancels a pending frame` (finding 2, replaces the weaker unmount test)
- Failure seen: both new tests need the resize listener the hook did not have: the first polls `l1:0` until timeout
  (no measurement without a scroll), the second finds only `['scroll']` among the added listeners.

### Green
- Files changed: `packages/ui/src/components/LayerExplorer/useCurrentLayer.ts` (a passive `resize` listener shares
  the frame-throttled `scheduleMeasure` with `scroll`; cleanup removes both; header and the `LayerObserverEntry`
  JSDoc reworded, finding 3); `useCurrentLayer.test.tsx` (above); this change log
- Passing run: `npx vitest run --project unit src/components/LayerExplorer/useCurrentLayer.test.tsx` (in
  `packages/ui`) -> `Tests  13 passed (13)`

### Checks
- `pnpm --filter @modular-house/ui lint` and `typecheck` -> exit 0

### Deviations
- none

### Open for the owner
- none

## [2026-12-18T17:20:57+00:00] - fix(ui): measure layer positions live in the current layer hook

**Outcome sought:** as the first entry; this entry answers the FAIL review (`review-log.md`, 2026-12-18).
**Sources:** `specs/014-info-page/T11-use-current-layer/review-log.md`, findings 1 to 5.

### Red
- Test: `useCurrentLayer.test.tsx`, rewritten so positions come from real scrolling (800x600, 100px sticky panel,
  300px cards) and fake entries are only triggers. New cases: `does not count a heading exactly at the edge as
  passed` (finding 4), `measures every heading on each trigger, so a jump needs no crossing entry` and `re-measures
  on scroll even when the observer reports nothing` (finding 1), `disconnects on unmount and stops measuring on
  scroll`; the real-observer case now waits two animation frames for the first reports, then jumps down, steps on
  and jumps back to the top (finding 2).
- Failure seen: against the committed hook, `Tests  6 failed | 6 passed (12)`: the trailing-scroll, jump, scroll
  listener, end-of-list, unmount-listener and real-observer cases (for example the real case stays on `a1:0` /
  `a5:4` instead of following the jump).

### Green
- Files changed: `packages/ui/src/components/LayerExplorer/useCurrentLayer.ts` (observer entries and a passive,
  frame-throttled window scroll listener only trigger `measure()`, which reads every heading and the last card with
  `getBoundingClientRect` against the panel edge measured at that moment; header rewritten: rules, the n-1 skip of
  the end-of-list rule (finding 3), live edge measurement (finding 5) and the window-viewport limitation);
  `useCurrentLayer.test.tsx` (above); this change log
- Passing run: `npx vitest run --project unit src/components/LayerExplorer/useCurrentLayer.test.tsx` (in
  `packages/ui`) -> `Tests  12 passed (12)`

### Checks
- `pnpm --filter @modular-house/ui lint` and `typecheck` -> exit 0
- `pnpm --filter @modular-house/ui test`:
  - `Test Files  56 passed (56)`
  - `Tests  301 passed | 1 skipped (302)`

### Deviations
- Supersedes the first entry's "edge measured when the observer is created": the edge is now measured on every
  measurement; only the observer's root margin (a trigger setting) keeps its creation-time value.
- A window scroll listener is added beside the observer, as the review suggested; the observer alone cannot
  report jumps in which no target crosses a threshold.

### Open for the owner
- none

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
