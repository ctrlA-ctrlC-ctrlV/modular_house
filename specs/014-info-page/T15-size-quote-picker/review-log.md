# Review log: T15 `SizeQuotePicker`

## 2026-12-18 - T15 (baseline: dad5e92, reviewed: dd76ad0)

T15 - PASS-WITH-NITS - behaviour, typing, tests and canvas match meet the task; every behaviour mutation is
killed; two documentation nits in the file headers.

**Done when, line by line:**
- [x] Outcome file and props - `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.tsx:109-160`: `kicker`,
  `heading`, `copy`, `phone: QuotePhoneLink` (`{ display: string; href: string }`, `:79-84`), `groupLabel`,
  `sizes: ReadonlyArray<QuoteSizeOption>`, `defaultSizeId`, `formatPrice: (cents: number) => string`, `ctaLabel`,
  `onSizePick?: (sizeId: string) => void`, `onQuoteRequest: (sizeId: string) => void`. Exported interface, JSDoc on
  every member, `@default` on every optional member ("Typing rules"). `QuoteSizeOption` (`:67-76`) is a structural
  subset of `QuoteSize` in `apps/web/src/types/how-we-build.ts:101-109`, so the page passes its sizes without
  conversion.
- [x] `role="group"` of buttons with `aria-pressed` - `SizeQuotePicker.tsx:249-268`, `aria-label={groupLabel}`,
  each `type="button"`. Mutation "first size also pressed" fails 3 tests.
- [x] Live summary "<name>, <area>m², from <price>." - `:273-278` (`aria-live="polite"`), default formatter `:105-106`.
  Tests pin "The Medium, 20m², from €20,500." and the update on pick. Mutation "summary stays on the default size"
  fails 1 test; mutation "drop `aria-live`" fails 1 test.
- [x] "Get a Free Quote" is a `<button type="button">`, not a link, calls `onQuoteRequest` with the picked size -
  `:222-226`, `:281-288`. Mutations "called with `defaultSizeId`" (1 failed), "called twice" (2 failed),
  "`type="submit"`" (1 failed) are killed.
- [x] Component knows nothing about the enquiry form - no import of `EnquiryFormModal`, no route, no `/contact` link
  (test "renders the quote action as a button, not a link, and no contact link"); matches "Decisions already
  made", item 7, which supersedes the `/contact?product=` link and `renderLink` of plan.md, section "3.2 New
  components", `SizeQuotePicker`.
- [x] Tests first: exactly one pressed; picking updates the summary and calls `onSizePick`; quote calls
  `onQuoteRequest` once with the picked id; unknown default falls back to the first size; phone `tel:` href -
  `SizeQuotePicker.test.tsx:109-116`, `:136-191`. Mutations "no `?? sizes[0]` fallback" (1 failed), "href built
  from `phone.display`" (1 failed), "`onSizePick` not called" (1 failed), "re-pick calls `onSizePick`" (1 failed)
  are killed.
- [x] Tests pass - re-run below.
- [x] Price from props only; no price literal in the component - prices reach the DOM only through
  `formatPrice(size.priceCents)` (`:264`) and `formatPrice(pickedSize.priceCents)` (`:276`). `grep` for
  `43,450|4345000|€` in `SizeQuotePicker.tsx` finds only the JSDoc example at `:124`. Mutations "summary price
  hard-coded to '€43,450'" (6 failed) and "meta price from a literal 4345000" (3 failed) are killed; test "follows
  a price change in props" re-renders with a new price.

**Canvas and plan comparison** (`specs/014-info-page/design/canvas/PicPageD.dc.html`, `PicPageT.dc.html`,
`PicPageM2.dc.html`, `section id="quote"` and `.hwb-size` styles; `tokens.css`, `[data-theme="dark"]`):
padding 120/70, 88/40, 64/20; 12-column grid with intro `span 5` and controls `7 / span 6` on desktop, stacked with
`margin-top: 32px; gap: 16px` on tablet and phone; sizes 2 / 4 / 2 columns; heading 47/53, 38/44, 32/36; copy 18/30
(17/27 phone), `max-width: 46ch`; size button 18px padding, `min-height: 56px`, name 20/26, meta 16/22; picked
state `border: var(--ochre)` plus `inset 0 0 0 1px var(--ochre)` (the canvas `bd`/`ring` values); hover border
`--accent-text`; focus ring 2px ochre, offset 2px; summary box 20px 22px; full-width quote button on phone (`block`).
All dark-theme fallbacks match `tokens.css` (`#0a0d0e`, `#161e1f`, `#243031`, `#b8bcc4`, `#f1cc53`, `#c26536`,
`#b55329`, `#9f4017`). Copy wording: README, section "Page copy outside `content.js`", Quote, is reproduced by
`copy` + " " + phone link + "." and by the default meta, summary and summary label. Breakpoints 1024/640 match
plan.md, section "3.4 Responsive layout".

**Re-run by the reviewer** (in `packages/ui`):
- `timeout 280 npx vitest run --project unit src/components/SizeQuotePicker` -> `Test Files 1 passed (1)`,
  `Tests 21 passed (21)`
- `timeout 280 npx vitest run --project storybook src/components/SizeQuotePicker` -> `Test Files 1 passed (1)`,
  `Tests 4 passed (4)`
- `pnpm lint` -> exit 0 (`--max-warnings 0`)
- `pnpm typecheck` -> `tsc --noEmit` exit 0
- Mutation checks (each applied to one file of the task commit, run, restored with `git checkout -- <file>`):
  component - two pressed, stale summary, quote with default id, quote twice, no first-size fallback, phone href
  from display text, hard-coded summary price, hard-coded meta price, `onSizePick` missing, `onSizePick` on
  re-pick, no `aria-live`, quote `type="submit"`: all killed. CSS - desktop 3 columns, tablet 2 columns, phone 4
  columns, tablet not stacked, phone quote not full width, quote button below 44px: all killed. One survivor:
  size button `min-height: 20px; padding: 2px` passes, because the two text lines alone keep the button above
  44px; the 44px requirement still holds, so this is not a finding. The `__screenshots__/` folder created inside
  `src/components/SizeQuotePicker/` by the failing runs was deleted; `git status --short` is clean apart from this
  log.

**Typing audit:** `any` found: none. `unknown` uses: none (the grep hits are the English word "unknown" in
comments, test names and the change log). `as` hits: prose only ("as dialled", "as an `h2`", "as displayed"); no
casts. `@ts-ignore` / `@ts-expect-error` / `eslint-disable`: none. Non-null `!`: none (tests narrow with
`if (!x) throw`).

**Diff audit:** `git diff --name-only dad5e92 dd76ad0` lists 7 files; each is named in the change log: yes.
Dependency or lockfile changes: none. `packages/ui/src/index.ts` receives one added export block
(`:98-108`), no existing line changed (Open-Closed Principle). BEM: every class in the new files uses the
`size-quote-picker` prefix. Non-ASCII in the diff: only `²`, `·`, `€` (copy and examples); no emoji. Comments are
documentation style; first-person words appear only inside fixture copy ("we will send you a free quote").

**Deviations judged:**
- Optional `formatSizeMeta`, `formatSummary`, `labels`, `id`, `className` - accepted; extension points with
  defaults that reproduce the README wording, closed for modification.
- `copy` followed by the phone link and a full stop - accepted; matches the README sentence and keeps the number
  in one prop.
- Re-picking the pressed size is a no-op without `onSizePick` - accepted; avoids duplicate `size_pick` events and
  is tested.
- Empty `sizes`: no group, empty summary, disabled quote button - accepted; tested.
- `defaultSizeId` read on mount only - accepted; the uncontrolled pattern is documented in the header
  (`SizeQuotePicker.tsx:35-37`) and the fallback covers a removed id.
- `--brand-night` with the canvas fallback instead of `--brand-bg-dark` - accepted; follows the canvas and is
  raised for the owner. Related, for the owner's open question: the copy, meta and summary label use the canvas
  `--on-panel-muted` (`#b8bcc4`), while plan.md, section "3.4 Responsive layout", asks reading text to use the
  `title` token (white on dark). The canvas is explicit here and contrast is about 10:1; recorded, not a finding.
- Quote button styled as the canvas default `Button`, full width on phones - accepted; tested.

**Findings:**
1. `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.css:12-18` - nit - the LAYOUT references name
   `PicPageD.dc.html` with its directory but no section, and `PicPageT.dc.html` / `PicPageM2.dc.html` with neither
   directory nor section. Name the section (`section id="quote"`) and the directory
   (`specs/014-info-page/design/canvas/`) once for all three, as the `.tsx` header does at `:21-22`.
2. `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.tsx:14` - nit - the LAYOUT sketch writes
   `[kicker]`, which reads as optional, but `kicker` is a required prop and always rendered (`:111`, `:234`).
   Drop the brackets.
