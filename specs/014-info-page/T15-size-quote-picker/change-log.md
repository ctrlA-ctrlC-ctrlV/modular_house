# Change log: T15 `SizeQuotePicker`

## [2026-12-18T21:15:00+00:00] - fix(ui): keep the quote picker heading and summary light on host pages

**Outcome sought:** as the first entry. This entry fixes a defect found while checking the built page during T20
(`specs/014-info-page/T20-build-verification/change-log.md`): in the web app the heading "Pick a size and we’ll send
you a free quote" rendered rgb(18, 20, 20) on the near-black section, and the summary sentence rgb(85, 85, 85).
**Sources:** built page `apps/web/dist/client/how-we-build/index.html` served by `vite preview`, computed styles read
in Chromium; matching rules found in the page's stylesheets: `h1, ..., h6:not(:where(.admin-root, .admin-root *))
{ color: var(--brand-title) }` and the global paragraph colour of `apps/web/src/styles/style.css`.

### Red
- Test: `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.test.tsx` - `host page styles > keeps the heading
  and the summary sentence light on the dark background` and `> leaves no text in the host page heading or paragraph
  colours` (both add element-level `h2` and `p` colour rules, as the web app does)
- Failure seen: `AssertionError: expected 'rgb(18, 20, 20)' to be 'rgb(255, 255, 255)'`; `expected [
  'size-quote-picker__heading', …(1) ] to deeply equal []`

### Green
- Files changed: `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.css` (`color:
  var(--size-quote-picker-ink)` on `__heading` and `__summary-text`, with a comment on why text colours are set per
  element); `SizeQuotePicker.test.tsx` (the two tests above); this change log
- Passing run: `npx vitest run --project unit src/components/SizeQuotePicker` (in `packages/ui`) -> `Tests  23 passed
  (23)`

### Checks
- `pnpm --filter @modular-house/ui lint` -> exit 0 (run with the T20 checks)

### Deviations
- none

### Open for the owner
- none

## [2026-12-18T19:57:48+00:00] - docs(ui): address the T15 review nits in the size quote picker headers

**Outcome sought:** as the first entry; this entry answers the PASS-WITH-NITS review (`review-log.md`, top entry,
2026-12-18).
**Sources:** `specs/014-info-page/T15-size-quote-picker/review-log.md`, findings 1 and 2.

### Red
- Comment-only change; no test applies.

### Green
- Files changed: `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.css` (LAYOUT header names
  `specs/014-info-page/design/canvas/` and `section id="quote"` once for all three artboards; finding 1);
  `SizeQuotePicker.tsx` (LAYOUT sketch shows the kicker as required; finding 2); this change log
- Passing run: `npx vitest run --project unit src/components/SizeQuotePicker` (in `packages/ui`) ->
  `Tests  21 passed (21)`

### Checks
- `pnpm --filter @modular-house/ui lint` -> exit 0
- Phase 3 checks (run after `dd76ad0`, before this comment-only change): `pnpm --filter @modular-house/ui test` ->
  `Test Files  64 passed (64)`, `Tests  406 passed | 1 skipped (407)`; `pnpm --filter @modular-house/web test:run`
  -> `Test Files  72 passed (72)`, `Tests  619 passed (619)`; `pnpm lint` and `pnpm typecheck` -> all packages
  done, exit 0

### Deviations
- none

### Open for the owner
- none beyond the first entry

## [2026-12-18T19:46:53+00:00] - feat(ui): add the size quote picker with a live summary and quote button

**Outcome sought:** `SizeQuotePicker/SizeQuotePicker.tsx`. Props: `kicker`, `heading`, `copy`, `phone: { display:
string; href: string }`, `groupLabel`, `sizes: ReadonlyArray<QuoteSizeOption>`, `defaultSizeId`, `formatPrice:
(cents: number) => string`, `ctaLabel`, `onSizePick?: (sizeId: string) => void`, `onQuoteRequest: (sizeId: string)
=> void`. A `role="group"` of buttons with `aria-pressed`, a live summary ("The Studio, 25m², from €43,450."), and
a "Get a Free Quote" `<button type="button">` (not a link) that calls `onQuoteRequest` with the picked size. The
component knows nothing about the enquiry form; the page opens it (T17).
**Sources:** `specs/014-info-page/plan.md`, section "3.2 New components", `SizeQuotePicker`, and section "3.4
Responsive layout" (typography, touch targets, focus ring); `specs/014-info-page/implementation-script.md`,
section "Decisions already made", item 7, and section "Worklist", task T15; `specs/014-info-page/design/README.md`,
section "Page copy outside `content.js`", Quote; `specs/014-info-page/design/canvas/PicPageD.dc.html`,
`PicPageT.dc.html` and `PicPageM2.dc.html` (`section id="quote"`, `.hwb-size` styles).

### Red
- Test: `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.test.tsx` - 21 tests (structure, selection,
  quote request, prices, customisation, responsive layout)
- Failure seen: `Error: Failed to import test file .../SizeQuotePicker/SizeQuotePicker.test.tsx` (the module
  `./SizeQuotePicker` did not exist yet), `Test Files  1 failed (1)`, `Tests  no tests`

### Green
- Files changed:
  - `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.tsx` (new: types `QuoteSizeOption`,
    `QuotePhoneLink`, `SizeQuotePickerLabels`, `QuoteSizeFormatter`, `SizeQuotePickerProps`; default formatters
    for the button meta line and the summary; the component)
  - `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.css` (new: dark section; 12-column desktop grid,
    stacked tablet and phone; sizes 2 / 4 / 2 columns; picked size ring in ochre)
  - `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.stories.tsx` (new: Desktop1440, Tablet834,
    Phone390, UnknownDefault; generic sizes and fixture prices)
  - `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.test.tsx` (new, above)
  - `packages/ui/src/index.ts` (exports the component, its types, labels and default formatters)
  - `specs/014-info-page/implementation-script.md` (T15 ticked, with a note)
  - `specs/014-info-page/T15-size-quote-picker/change-log.md` (this file)
- Passing run: `npx vitest run --project unit src/components/SizeQuotePicker` (in `packages/ui`) ->
  `Test Files  1 passed (1)`, `Tests  21 passed (21)`

### Checks
- `pnpm --filter @modular-house/ui lint` -> exit 0, no warnings
- `pnpm --filter @modular-house/ui typecheck` -> `tsc --noEmit` exit 0
- `pnpm --filter @modular-house/ui test` -> `Test Files  64 passed (64)`, `Tests  406 passed | 1 skipped (407)`
- `grep -rn "43,450\|4345000\|4_345_000\|15m²\|25m²" packages/ui/src/components/SizeQuotePicker` -> no match. Prices
  reach the screen only through `formatPrice(size.priceCents)`; the test "follows a price change in props" re-renders
  with a new price and sees it in the summary.

### Deviations
- Optional props beyond the task text: `formatSizeMeta` and `formatSummary` (defaults produce the README wording
  "<area>m² · from <price>" and "<name>, <area>m², from <price>."), `labels.summary` (default "Your quote
  request"), `id` and `className`.
- The copy sentence is assembled as `{copy} <a href={phone.href}>{phone.display}</a>.`: `copy` holds the text up to
  "Call us on", and the component adds the link and the full stop, matching the README text "Prefer to talk it
  through? Call us on +353 83 028 0000."
- Picking the size that is already pressed does nothing and does not call `onSizePick` (no repeated `size_pick`
  analytics events).
- With an empty `sizes` list the group is not rendered, the summary is empty and the quote button is disabled.
- `defaultSizeId` seeds the picked size on mount only; later changes to it are ignored unless the picked id
  disappears from `sizes`.
- Background colour reads `--brand-night` (fallback `#0a0d0e`, canvas `--night`), not `--brand-bg-dark`, which
  apps/web defines as `#1a1714` (warmer than the canvas). The panel, ochre and muted-text tokens
  (`--brand-panel`, `--brand-panel-raised`, `--brand-ochre`, `--brand-on-panel-muted`, `--brand-accent-text-dark`)
  do not exist yet, so the canvas fallbacks apply.
- The quote button is the canvas default `Button` (accent `#b55329`, white text; `--brand-link` and
  `--brand-link-hover`), full width on phones as on `PicPageM2.dc.html` (`block`).

### Open for the owner
- `--brand-bg-dark` (`#1a1714`) and the canvas `--night` (`#0a0d0e`) differ; the section follows the canvas.
  Confirm which dark the page should use (T17's dark `StatsBar` will face the same choice).
- Copy text colour on dark (`#b8bcc4` on `#0a0d0e`) follows the canvas `--on-panel-muted`; contrast is about
  10:1, so it meets the plan's readability intent although it is not the `title` token.
