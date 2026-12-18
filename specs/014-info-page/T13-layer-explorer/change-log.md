# Change log: T13 `LayerExplorer`

## [2026-12-18T18:14:58+00:00] - fix(ui): address the T13 re-review nits in the explorer and card

**Outcome sought:** as the first entry; this entry answers the PASS-WITH-NITS re-review (`review-log.md`, top
entry, 2026-12-18).
**Sources:** `specs/014-info-page/T13-layer-explorer/review-log.md`, re-review findings 1 to 3.

### Red
- Test: the deep-link tests now assert `window.scrollTo` with `behavior: 'instant'` (finding 1); new `makes a card
  current when a native anchor scroll brings it in, through its scroll margin` in `LayerExplorer.test.tsx`
  (finding 2); `LayerCard.test.tsx` expects a scroll margin of offset - 32px - 1px (`479px` for a 512px offset)
- Failure seen: `Tests  2 failed | 25 passed (27)`: the native anchor case stayed on `f-one`, and the card's margin
  was `512px`

### Green
- Files changed: `packages/ui/src/components/LayerCard/LayerCard.css` (`--layer-card-padding-top: 32px` drives the
  top padding, and `scroll-margin-top: calc(var(--layer-explorer-scroll-offset, 0px) - var(--layer-card-padding-top)
  - 1px)`, so any anchor scroll lands the heading just above the panel edge); `LayerCard.test.tsx`,
  `LayerExplorer.test.tsx` (above); this change log
- Passing run: `npx vitest run --project unit src/components/LayerExplorer src/components/LayerCard
  src/components/LayerPanel` (in `packages/ui`) -> `Tests  91 passed (91)`

### Checks
- `pnpm --filter @modular-house/ui lint` and `typecheck` -> exit 0

### Deviations
- `LayerCard` (T08) changes its scroll margin: plan section "3.2 New components" sets it to "header + measured panel
  height"; it is now that value less the card's top padding and 1px, matching the current-layer rule of T11.
  Supersedes the previous entry's note that only the browser's own fragment scroll uses the card-top alignment.
- Finding 3 (a deep link the page cannot scroll far enough for ends on the last layer, by the end-of-list rule) is
  carried to the owner; it needs a page-level decision (content below the explorer on the real page avoids it).

### Open for the owner
- On a page with too little content below the explorer, a deep link to a middle layer ends on the last layer.
  The How We Build page has the checklist and quote sections below, so this is not expected there; confirm in the
  phase 6 manual check.

## [2026-12-18T18:05:54+00:00] - fix(ui): make a deep-linked layer current in the layer explorer

**Outcome sought:** as the first entry; this entry answers the FAIL review (`review-log.md`, 2026-12-18).
**Sources:** `specs/014-info-page/T13-layer-explorer/review-log.md`, findings 1 to 6.

### Red
- Test: `at 1440x900 / at 390x844 a layer hash opens its part and makes that middle layer current` (finding 1,
  replacing the test that only checked a `scrollIntoView` call); the tab-change test now scrolls to the last layer
  before clicking (finding 3); sticky offsets in the tests are 80 / 40, away from the CSS fallbacks (finding 2);
  `passes the panel element to a callback ref, and null on unmount` in `LayerPanel.test.tsx` (finding 5)
- Failure seen: `Tests  2 failed | 36 passed (38)`: both deep-link cases stayed on the previous layer (`w-render`)

### Green
- Files changed: `packages/ui/src/components/LayerExplorer/LayerExplorer.tsx` (the deep-link effect scrolls the
  layer's heading to 1px above the panel's bottom edge with an instant `window.scrollTo`, instead of
  `scrollIntoView`; header and the dwell constant name `specs/014-info-page/plan.md`, finding 4);
  `useCurrentLayer.ts` (`findLayerHeading` exported and used, so both agree on the measured element);
  `LayerExplorer.stories.tsx` (document reference, finding 4); `LayerExplorer.test.tsx` and `LayerPanel.test.tsx`
  (above); this change log (finding 6: the suite result below; the first entry's empty result line was a logging
  slip, the suite had passed with 60 files, 351 passed and 1 skipped)
- Passing run: `npx vitest run --project unit src/components/LayerExplorer/LayerExplorer.test.tsx
  src/components/LayerPanel/LayerPanel.test.tsx` (in `packages/ui`) -> `Tests  38 passed (38)`, twice

### Checks
- `pnpm --filter @modular-house/ui lint` and `typecheck` -> exit 0
- `pnpm --filter @modular-house/ui test`:
  - `Test Files  60 passed (60)`
  - `Tests  353 passed | 1 skipped (354)`

### Deviations
- The deep-linked layer's heading sits 1px under the panel edge (its card's top padding is under the panel), so
  the native `scroll-margin-top` alignment (card top at the edge) is only used by the browser's own fragment
  scroll before the explorer adjusts it.

### Open for the owner
- none

## [2026-12-18T17:54:58+00:00] - feat(ui): compose the layer explorer from tabs, panel, cards and hooks

**Outcome sought:** `LayerExplorer/LayerExplorer.tsx` composes T07, T08, T12 and hooks T09 to T11. Props: `parts`,
`initialPartId?`, `stickyTopOffset: { desktop; phone }`, `onTabChange?`, `onLayerView?`, `onReachedEnd?`,
`renderIllustration?`. Owns only `activePartId` and `currentLayerId`. A tab change swaps panel and list, jumps (no
smooth scroll) to the top of the panel and makes layer 1 current. `onLayerView` through `useDwell` at 1000ms;
`onReachedEnd` once per part per mount. The next layer's drawing is preloaded. At 640px and below the part summary
is the first list item. Stories for each part at 1440, 834 and 390.
**Sources:** `specs/014-info-page/plan.md`, section "3.2 New components", LayerExplorer, section "3.4 Responsive
layout", section "2. Assets" (last bullet, preload), section "5. Analytics" (payloads) and section "6. Testing"
("Storybook"); `specs/014-info-page/design/canvas/PicExplorerM.dc.html` (phone list opening with the lead).

### Red
- Test: `packages/ui/src/components/LayerExplorer/LayerExplorer.test.tsx` - all 15 tests; and the regression test
  `forwards its ref to the sticky panel element` in `LayerPanel.test.tsx`
- Failure seen: `Error: Failed to import test file .../LayerExplorer.test.tsx` / `TypeError: Failed to fetch
  dynamically imported module` (the component did not exist); the LayerPanel ref test failed with `Tests  1 failed |
  20 passed (21)` before `forwardRef`.

### Green
- Files changed: `packages/ui/src/components/LayerExplorer/LayerExplorer.tsx` (new: `StickyTopOffset`,
  `LayerViewEvent`, `LayerExplorerProps`, `LayerExplorer`); `LayerExplorer.css` (new: sticky offsets handed to the
  panel through `--layer-panel-sticky-top`, list padding per breakpoint, phone-only intro); `LayerExplorer.stories.tsx`
  (new: nine stories, three parts by three custom viewport presets); `LayerExplorer.test.tsx` (new: tabs inside the
  panel and tabpanel labelling; `initialPartId`; sticky top 64px / 56px; phone intro order at 390px and hidden at
  1440px; tab change resets to layer 1, writes `#roof`, calls `onTabChange` once and not for the active tab; instant
  jump inside the list and no scroll above it; `#roof` on mount; `#w-frame` opens Wall and scrolls that card into
  view; `onLayerView` payload and count; `onReachedEnd` once per part; preload of the next SVG, AVIF candidates of
  the next raster drawing, nothing on the last layer); `packages/ui/src/components/LayerPanel/LayerPanel.tsx`
  (`forwardRef` to the panel element; `getLayerIllustrationPreload` and `LayerIllustrationPreload` shared by the
  renderer and the explorer); `LayerPanel.test.tsx` (ref regression test); `packages/ui/src/index.ts` (exports);
  `specs/014-info-page/implementation-script.md` (T13 box ticked); this change log
- Passing run: `npx vitest run --project unit src/components/LayerExplorer/LayerExplorer.test.tsx` (in `packages/ui`)
  -> `Tests  15 passed (15)`; `npx vitest run --project storybook src/components/LayerExplorer` -> `Tests  9 passed
  (9)`; `LayerPanel.test.tsx` -> `Tests  21 passed (21)`

### Checks
- `pnpm --filter @modular-house/ui lint` -> exit 0; `pnpm --filter @modular-house/ui typecheck` -> exit 0
- `pnpm --filter @modular-house/ui test`:
  - ``

### Deviations
- `LayerPanel` (T12, reused) gains a forwarded ref (additive, with a regression test), so the explorer measures the
  reading edge from the panel element; and exports `getLayerIllustrationPreload`, so the preload asks for exactly
  what the default renderer would load (AVIF candidates with `type="image/avif"`, other srcSets, or the SVG `src`).
- Preload is a `<link rel="preload" as="image">` rendered inside the section, not an `Image` object, so it also
  appears in the prerendered HTML and carries `imagesrcset` / `imagesizes`. With a custom `renderIllustration` the
  preload still describes the default renderer's request.
- The jump on a tab change happens only when the explorer's top has scrolled above the panel's sticky top (the
  reader is inside the list); above the explorer the page does not move. It uses `behavior: 'instant'` so a global
  `scroll-behavior: smooth` does not animate it.
- Optional props beyond the task: `tabsAriaLabel` (default 'Part of the building') and `className`.
- Callback payloads follow plan section 5: `onTabChange(partId)`, `onLayerView({ partId, layerId })`,
  `onReachedEnd(partId)`. `onTabChange` fires for selections by the reader only, not for the hash on mount.
- At 640px and below the part summary (lead and summary) opens the tab panel, before the `ol`, rather than as an
  `li` inside it, so the list holds only layers. The canvas phone list also shows the "Scroll down through each
  layer" hint there; it is left out, as the panel already shows "Now reading" and progress.
- Carried from T10 and T11 (recorded in the file header): the hash is read on mount only and written past any
  router; with short cards, layer n-1 can be skipped by the end-of-list rule.
- The stories use custom viewport presets (1440x900, 834x1112, 390x844) set through `parameters.viewport.options`.

### Open for the owner
- Decide whether in-page links to `#roof` after load should switch tabs (needs a `hashchange` listener) and whether
  tab changes should go through the router; both are outside this task.
