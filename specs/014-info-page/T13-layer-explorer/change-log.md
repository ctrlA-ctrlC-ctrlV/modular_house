# Change log: T13 `LayerExplorer`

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
