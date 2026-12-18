# Change log: T07 `LayerTabs`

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
