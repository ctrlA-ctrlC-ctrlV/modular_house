# Change log: T12 `LayerPanel`

## [2026-12-18T17:46:41+00:00] - fix(ui): address the T12 review nits in the layer panel

**Outcome sought:** as the first entry; this entry answers the PASS-WITH-NITS review (`review-log.md`, 2026-12-18).
**Sources:** `specs/014-info-page/T12-layer-panel/review-log.md`, findings 1 to 7.

### Red
- Test: four new tests in `LayerPanel.test.tsx`: `shows the current descriptor when two layers share a drawing file`
  (finding 1), `sizes raster drawings for phone, tablet and desktop slots` (finding 2), `puts a srcSet without WebP
  candidates on a plain img, without a picture` (finding 3), `removes the scroll offset from its parent on unmount`
  (finding 5). The fixture gains a sixth wall layer (marker 6), so the marker-5 test expects segment 6 empty
  (finding 7).
- Failure seen: `Tests  4 failed | 16 passed (20)` (the four new tests)

### Green
- Files changed: `packages/ui/src/components/LayerPanel/LayerPanel.tsx` (the current slot renders the descriptor
  from props and the state keeps only the last and the leaving drawing; `sizes` gains `(max-width: 1024px) 50vw`;
  a non-WebP `srcSet` goes on the `<img>` and no WebP source is emitted; the offset property is removed on
  unmount); `LayerPanel.stories.tsx` (finding 6: header corrected, Phone uses `mobile2`, 414px);
  `LayerPanel.test.tsx` (above); `packages/ui/src/index.ts` (finding 4: `measurePanelEdge` is no longer a package
  export; it stays exported from `useCurrentLayer.ts` for `LayerPanel`); this change log
- Passing run: `npx vitest run --project unit src/components/LayerPanel/LayerPanel.test.tsx` (in `packages/ui`) ->
  `Tests  20 passed (20)`; storybook project -> `Tests  4 passed (4)`

### Checks
- `pnpm --filter @modular-house/ui lint` and `typecheck` -> exit 0

### Deviations
- none

### Open for the owner
- none

## [2026-12-18T17:36:53+00:00] - feat(ui): add the sticky layer panel with drawing, progress and announcements

**Outcome sought:** `LayerPanel/LayerPanel.tsx` with props `part`, `partIndex`, `partCount`, `currentLayer`,
`renderIllustration?` (default: `<picture>` with AVIF and WebP sources when `srcSet` is present, otherwise a plain
`<img>`, always with reserved `width`/`height`). Shows title, lead and part summary, layer count,
`formatPartLabel`, "Now reading: <marker>. <name>" announced through `aria-live="polite"` only after 500ms without
change, and a segmented progress bar filled from position 1 to the current position. 200ms cross-fade, none under
`prefers-reduced-motion`. Sentinel and observer add `layer-panel--overlaid` (shadow-overlay token, 300ms fade). The
panel writes its measured height to `--layer-explorer-scroll-offset`.
**Sources:** `specs/014-info-page/plan.md`, section "3.2 New components", LayerPanel, and section "3.4 Responsive
layout"; `specs/014-info-page/design/README.md`, sections "Display rules from the canvas" and "Asset notes for T06
and T16" (one reserved box for all wall viewBoxes); `specs/014-info-page/design/canvas/PicExplorerD.dc.html`,
`PicExplorerT.dc.html`, `PicExplorerM.dc.html` (panel markup and sizes); `specs/014-info-page/implementation-script.md`,
"Decisions already made", item 9.

### Red
- Test: `packages/ui/src/components/LayerPanel/LayerPanel.test.tsx` - all 16 tests
- Failure seen: `Error: Failed to import test file .../LayerPanel.test.tsx` / `TypeError: Failed to fetch dynamically
  imported module` (the component did not exist)

### Green
- Files changed: `packages/ui/src/components/LayerPanel/LayerPanel.tsx` (new: `LayerPanelLabels`,
  `DEFAULT_LAYER_PANEL_LABELS`, `LayerPanelProps`, `renderLayerIllustration`, `LayerPanel`); `LayerPanel.css` (new:
  desktop 12-column, tablet 8-column and phone layouts, reserved 400px / 250px box, cross-fade and shadow
  transitions, reduced-motion rules); `LayerPanel.stories.tsx` (new: Desktop, Tablet, Phone, WithTabs, each with
  layer stepping); `LayerPanel.test.tsx` (new: summary texts, header slot, debounced live region, progress for 1A,
  1B and 5, SVG `<img>`, WebP `<picture>` with AVIF and WebP sources and `sizes`, custom renderer, reserved box at
  1440, 834 and 390 across a swap, 200ms cross-fade, reduced motion via CDP emulation, scroll offset on the parent,
  overlaid on scroll and off at the top); `packages/ui/src/components/LayerExplorer/useCurrentLayer.ts`
  (`measurePanelEdge` exported for reuse); `packages/ui/src/index.ts` (exports); `specs/014-info-page/implementation-script.md`
  (T12 box ticked); this change log
- Passing run: `npx vitest run --project unit src/components/LayerPanel/LayerPanel.test.tsx` (in `packages/ui`) ->
  `Tests  16 passed (16)`; `npx vitest run --project storybook src/components/LayerPanel` -> `Tests  4 passed (4)`

### Checks
- `pnpm --filter @modular-house/ui lint` -> exit 0; `pnpm --filter @modular-house/ui typecheck` -> exit 0
- `pnpm --filter @modular-house/ui test`:
  - `Test Files  58 passed (58)`
  - `Tests  322 passed | 1 skipped (323)`

### Deviations
- Optional props beyond the task: `header` (content placed inside the sticky panel, so T13 can put the part tabs in
  it as the canvas does), `labels` (panel wording, default `DEFAULT_LAYER_PANEL_LABELS`) and `className`.
- "Now reading" is shown at once in a visible line (`aria-hidden`), and a visually hidden `aria-live="polite"`
  copy follows after 500ms. The canvas makes the visible block the live region; splitting them keeps the visible
  text in step with the drawing while the announcement waits.
- The layer count is the number of marker positions (9 for the wall), as the canvas kicker "<n> layers" computes
  it; it is shown with the part label as "Part 2 of 3 · 9 layers".
- The AVIF source is derived from the WebP `srcSet` by swapping the extension; T06 writes both formats with the
  same stem. `sizes` is `(max-width: 640px) calc(100vw - 40px), 640px`.
- The scroll offset (sticky top plus panel height, the same edge `useCurrentLayer` measures) is written on the
  panel's parent element; T13 must make that parent contain the cards. The sticky top comes from
  `--layer-panel-sticky-top` on an ancestor (T13 sets 64px / 56px).
- The overlaid state is measured live on each observer entry and on scroll frames, as in T11, so jumps are handled.
- Reduced motion reuses `useMediaQuery` from `packages/ui/src/components/FeatureSection/`. It reads the preference
  in its first client render, so a reduced-motion visitor of a prerendered page may get a hydration mismatch on
  the modifier class; the CSS `@media (prefers-reduced-motion: reduce)` rules turn motion off regardless.
- The test imports `@vitest/browser-playwright` as a type only, to load the provider's typing of `cdp().send`.

### Open for the owner
- The panel shows "Part 2 of 3" next to the layer count; the canvas shows only "<n> layers". Confirm the extra
  label in Storybook (LayerPanel, Desktop).
