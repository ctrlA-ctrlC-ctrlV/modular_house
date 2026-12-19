# Change log: T07 `LayerTabs`

## [2026-12-18T16:41:55+00:00] - fix(ui): address the T07 review findings in the layer tabs

**Outcome sought:** as below; this entry answers the PASS-WITH-NITS review (`review-log.md`, 2026-12-18).
**Sources:** `specs/014-info-page/T07-layer-tabs/review-log.md`, findings 1 to 5.

### Red
- Test: `LayerTabs.test.tsx` - six new tests: `prevents the default scroll for handled keys only`, `gives each tab a
  stable id ...`, `keeps the first tab reachable when activeId matches no tab`, `fits every label inside its tab at
  320px / 360px / 390px in a 16px padded container`
- Failure seen: `SyntaxError: The requested module '/src/components/LayerTabs/LayerTabs.tsx' does not provide an
  export named 'getLayerTabId'`. With the new component but the previous stylesheet, the 320px and 360px fit tests
  fail (`2 failed | 15 passed (17)`).

### Green
- Files changed: `packages/ui/src/components/LayerTabs/LayerTabs.tsx` (finding 4: exported
  `getLayerTabId(controlsId, partId)` and an `id` on every tab, for `aria-labelledby` on the panel in T13; the first
  tab keeps `tabIndex=0` when `activeId` matches no tab); `LayerTabs.css` (finding 3: `white-space: nowrap`, phone
  padding 4px and `font-size: clamp(13px, 4.2vw, 18px)`, comment corrected; finding 5: hover applies to unselected
  tabs only); `LayerTabs.stories.tsx` (finding 1: Phone story uses `globals.viewport`); `LayerTabs.test.tsx` (finding
  2 and the tests above); this change log
- Passing run: `npx vitest run --project unit src/components/LayerTabs/LayerTabs.test.tsx` (in `packages/ui`) ->
  `Tests  17 passed (17)`; `npx vitest run --project storybook src/components/LayerTabs` -> `Tests  3 passed (3)`

### Checks
- `pnpm --filter @modular-house/ui lint` and `typecheck` -> exit 0

### Deviations
- The phone label size becomes fluid (13px at 320px wide up to 18px). The task fixes the tab heights only; at 390px
  the label is about 16px.
- `Header.stories.tsx` uses the same outdated `parameters.viewport` key; it is outside this task and left unchanged.

### Open for the owner
- At 320px the tab label is 13px, below the 16px label size in plan section "3.4 Responsive layout". Check on a
  small phone whether shorter labels or a two-line tab would read better.

## [2026-12-18T16:32:54+00:00] - feat(ui): add the layer tabs with the WAI-ARIA keyboard model

**Outcome sought:** `LayerTabs/LayerTabs.tsx` with `LayerTabsProps` (`tabs: ReadonlyArray<{ id: BuildPartId; label:
string; controlsId: string }>`, `activeId`, `onSelect`, `ariaLabel`). A `role="tablist"` of `role="tab"` buttons with
`aria-selected`, `aria-controls`, roving `tabIndex`; Left/Right wrap, Home/End jump; selection follows focus. 52px
tall, 48px at 640px and below; selected tab changes its fill colour, not only an underline.
**Sources:** `specs/014-info-page/plan.md`, section "3.2 New components", LayerTabs, and section "3.4 Responsive
layout" (tab heights, 2px accent focus ring); `specs/014-info-page/design/canvas/PicExplorerD.dc.html` (tab markup:
20px label, 10px gap, selected fill `--title` with `--bg` text); `specs/014-info-page/design/canvas/tokens.css`
(fallback colours); `specs/014-info-page/implementation-script.md`, section "Typing rules".

### Red
- Test: `packages/ui/src/components/LayerTabs/LayerTabs.test.tsx` - all 11 tests
- Failure seen: `Error: Failed to import test file .../LayerTabs.test.tsx` / `TypeError: Failed to fetch dynamically
  imported module` (the component did not exist)

### Green
- Files changed: `packages/ui/src/components/LayerTabs/LayerTabs.tsx` (new: `LayerTabItem`, `LayerTabsProps`,
  `LayerTabs`; a pure `getTargetIndex` for the key model; focus moved through button refs);
  `packages/ui/src/components/LayerTabs/LayerTabs.css` (new: BEM `layer-tabs`, component custom properties with
  canvas fallbacks, 52px/48px fixed heights, selected fill, focus ring, reduced motion);
  `packages/ui/src/components/LayerTabs/LayerTabs.stories.tsx` (new: WallSelected, Interactive, Phone);
  `packages/ui/src/components/LayerTabs/LayerTabs.test.tsx` (new); `packages/ui/src/index.ts` (export);
  `specs/014-info-page/implementation-script.md` (T07 box ticked); this change log
- Passing run: `npx vitest run --project unit src/components/LayerTabs/LayerTabs.test.tsx` (in `packages/ui`) ->
  `Tests  11 passed (11)`; `npx vitest run --project storybook src/components/LayerTabs` -> `Tests  3 passed (3)`

### Checks
- `pnpm --filter @modular-house/ui lint` -> exit 0; `pnpm --filter @modular-house/ui typecheck` -> exit 0
- `pnpm --filter @modular-house/ui test` -> `Test Files 51 passed (51)`, `Tests 250 passed | 1 skipped (251)`

### Deviations
- The tab item type is exported as `LayerTabItem` rather than written inline in `LayerTabsProps`, so callers and
  tests can type their data.
- An optional `className` prop is added, as on other components (`StatsBar`).
- Tab heights are fixed (`height`, not `min-height`) so the panel below cannot shift when the label font loads;
  the task asks for exact 52px and 48px values.
- The Phone story uses the `viewport` parameter (as `Header.stories.tsx` does) because the height is set by a
  viewport media query.

### Open for the owner
- none
