# Change log: T08 `LayerCard`

## [2026-12-18T16:51:34+00:00] - fix(ui): address the T08 review nits in the layer card

**Outcome sought:** as below; this entry answers the PASS-WITH-NITS review (`review-log.md`, 2026-12-18).
**Sources:** `specs/014-info-page/T08-layer-card/review-log.md`, findings 1 to 3.

### Red
- Test: `LayerCard.test.tsx` - `keeps the same left padding whether or not the layer is current, so text does not
  shift` (finding 1)
- Failure seen: `AssertionError: expected '16px' to be '0px' // Object.is equality`

### Green
- Files changed: `packages/ui/src/components/LayerCard/LayerCard.css` (every card reserves the 16px bar space with
  a transparent bar; the current card only changes the bar colour, with a 0.2s transition disabled under reduced
  motion; the T12 reference names its document and section, finding 2); `LayerCard.tsx` (finding 3:
  `DEFAULT_LAYER_CARD_LABELS` and the `labels` prop are `Readonly<LayerCardLabels>`; description rows are keyed by
  field name); `LayerCard.test.tsx` (new test above); this change log
- Passing run: `npx vitest run --project unit src/components/LayerCard/LayerCard.test.tsx` (in `packages/ui`) ->
  `Tests  10 passed (10)`; storybook project -> `Tests  4 passed (4)`

### Checks
- `pnpm --filter @modular-house/ui lint` and `typecheck` -> exit 0

### Deviations
- none

### Open for the owner
- none

## [2026-12-18T16:44:28+00:00] - feat(ui): add the layer card for the layer explorer list

**Outcome sought:** `LayerCard/LayerCard.tsx` renders one `article` with `id={layer.id}`, an `h3` "<marker>. <name>",
"<n>mm" or the tag, the option chip when present, and a `dl` with "What it is", "Why it matters to you", "Question
to ask any builder". `scroll-margin-top` reads the CSS custom property `--layer-explorer-scroll-offset`. Props:
`layer: BuildLayer`, `isCurrent: boolean`.
**Sources:** `specs/014-info-page/plan.md`, section "3.2 New components", LayerCard, and section "3.4 Responsive
layout" (typography, columns); `specs/014-info-page/design/README.md`, section "Display rules from the canvas";
`specs/014-info-page/design/canvas/PicExplorerD.dc.html` (card markup: 300px name column, 220px terms, 32px row
padding, chip style).

### Red
- Test: `packages/ui/src/components/LayerCard/LayerCard.test.tsx` - all 9 tests
- Failure seen: `Error: Failed to import test file .../LayerCard.test.tsx` / `TypeError: Failed to fetch dynamically
  imported module` (the component did not exist)

### Green
- Files changed: `packages/ui/src/components/LayerCard/LayerCard.tsx` (new: `LayerCardLabels`,
  `DEFAULT_LAYER_CARD_LABELS`, `LayerCardProps`, `LayerCard`); `LayerCard.css` (new: desktop, tablet and phone
  layouts, typography from plan 3.4, title colour for all reading text, `scroll-margin-top` from the custom
  property, current-layer accent bar); `LayerCard.stories.tsx` (new: PlainLayer, TaggedLayer, OptionLayer, Current);
  `LayerCard.test.tsx` (new); `packages/ui/src/index.ts` (exports); `specs/014-info-page/implementation-script.md`
  (T08 box ticked); this change log
- Passing run: `npx vitest run --project unit src/components/LayerCard/LayerCard.test.tsx` (in `packages/ui`) ->
  `Tests  9 passed (9)`; `npx vitest run --project storybook src/components/LayerCard` -> `Tests  4 passed (4)`

### Checks
- `pnpm --filter @modular-house/ui lint` -> exit 0; `pnpm --filter @modular-house/ui typecheck` -> exit 0
- `pnpm --filter @modular-house/ui test` -> `Test Files 53 passed (53)`, `Tests 269 passed | 1 skipped (270)`

### Deviations
- Two optional props beyond the task: `labels` (default `DEFAULT_LAYER_CARD_LABELS`, the page's wording), so the
  card can serve other spec pages without a code change, and `className`.
- The measure and the option note are two spans in one chip (`.layer-card__measure`, `.layer-card__option`), joined
  by a CSS " · " separator, matching the canvas chip "<mm>mm · <note>" while letting tests address each part.
- The current layer also gets an accent bar on its leading edge; the task asks only for `aria-current` and a
  modifier class, and the canvas shows no card highlight. The owner can drop the bar in T23 if it is unwanted.

### Open for the owner
- Confirm the current-layer accent bar against the canvas in Storybook (story "Current").
