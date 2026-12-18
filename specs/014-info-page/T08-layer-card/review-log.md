# Review log: T08 `LayerCard`

## 2026-12-18 - T08 (baseline: 2b1111b, reviewed: 8b43ef7)

T08 - PASS-WITH-NITS - the card meets every outcome and test line, each test fails under its mutation, and the
plan 3.4 typography and colour rules hold; three small nits remain, the main one being that the current-layer
accent bar shifts the card content sideways.

**Done when, line by line:**
- [x] One `article` with `id={layer.id}` - `LayerCard.tsx:129`; test "renders one article whose id is the layer
  id" fails when the `id` is removed (reviewer mutation).
- [x] `h3` "<marker>. <name>" - `LayerCard.tsx:131`; the same test fails when the ". " separator is dropped.
- [x] "<n>mm" or the tag, tag only without thickness - `LayerCard.tsx:93-98`; swapping the precedence (tag wins
  when both are set) fails "shows the tag only when there is no thickness, even if both are set".
- [x] Option chip only with an option group - `LayerCard.tsx:132-136`; always rendering the chip span fails
  "renders the option chip only for a layer with an option group". The " · " separator comes from CSS
  (`LayerCard.css:88-90`), matching `specs/014-info-page/design/README.md`, section "Display rules from the
  canvas" (chip "<mm>mm" or tag, then " · <option note>").
- [x] `dl` with three `dt`/`dd` pairs in order - `LayerCard.tsx:122-146`; reordering the pairs fails the order
  test and the labels test.
- [x] `isCurrent` sets `aria-current="true"` and a BEM modifier - `LayerCard.tsx:117, 129`; dropping either
  `aria-current` or `layer-card--current` fails "marks the current layer with aria-current and a BEM modifier".
- [x] `scroll-margin-top` resolves from `--layer-explorer-scroll-offset` - `LayerCard.css:52`; deleting the
  declaration fails the computed-style test (512px expected).
- [x] Props `layer: BuildLayer`, `isCurrent: boolean` - `LayerCard.tsx:68-83`, exported `LayerCardProps`, JSDoc
  on every member, `@default` on both optional members.
- [x] Stories cover a plain layer, a tagged layer and an A/B option - `LayerCard.stories.tsx` (PlainLayer,
  TaggedLayer, OptionLayer, plus Current); storybook project run passes 4 of 4.
- [x] Plan section "3.4 Responsive layout" typography (`specs/014-info-page/plan.md`) - body 18/30
  (`LayerCard.css:113-114`), 17/27 at 640px and below (`:147-148`); terms and chip 16px (`:82, :106`); names 26px
  (`:69`), 22px on phone (`:136`); name column 300px, terms 220px desktop, 190px tablet, stacked on phone; 32px
  row padding. All text inherits `--layer-card-ink` = `--brand-title`; no `ink-muted` or muted grey anywhere.
- [x] Export in `packages/ui/src/index.ts` - `LayerCard`, `DEFAULT_LAYER_CARD_LABELS`, `LayerCardProps`,
  `LayerCardLabels`.

**Re-run by the reviewer:** (in `packages/ui`)
- `timeout 280 npx vitest run --project unit src/components/LayerCard/LayerCard.test.tsx` -> `Tests 9 passed (9)`
- `timeout 280 npx vitest run --project storybook src/components/LayerCard` -> `Tests 4 passed (4)`
- `LayerCard.tsx` moved aside -> test file fails to import, `no tests` (FAIL); restored.
- Mutations, each restored with `git checkout`: thickness/tag precedence swapped (1 failed), chip always
  rendered (1 failed), `aria-current` removed (1 failed), BEM modifier removed (1 failed), `scroll-margin-top`
  removed from the CSS (1 failed), `dl` pairs reordered (2 failed), article `id` removed (1 failed), heading
  separator changed (1 failed). The `__screenshots__/` folder created by the failing runs was deleted.
- `pnpm --filter @modular-house/ui lint` -> exit 0; `pnpm --filter @modular-house/ui typecheck` -> exit 0.

**Typing audit:** `any` found: none. `unknown` uses: none. `git diff 2b1111b 8b43ef7 | grep -nE "\bany\b|as
unknown as|@ts-(ignore|expect-error)|\bas [A-Za-z]"` hits only prose in comments and test names ("as on the
canvas", "Question to ask"); no `as` casts and no non-null `!` in code or tests (tests narrow with a throwing
helper and optional chaining).

**Diff audit:** `git diff --name-only 2b1111b 8b43ef7` lists 7 files (`LayerCard.tsx`, `.css`, `.stories.tsx`,
`.test.tsx`, `packages/ui/src/index.ts`, `specs/014-info-page/implementation-script.md`, the change log); each is
named in the change log: yes. Dependency or lockfile changes: none.

**Deviations judged:**
- Optional `labels` (default `DEFAULT_LAYER_CARD_LABELS`) and `className`: accepted. They extend the card for
  other pages without modifying it (open-closed), are typed and documented, and are covered by a test.
- Measure and option note as two spans in one chip with a CSS separator: accepted; the visible text matches the
  canvas rule and each part stays addressable.
- Current-layer accent bar: accepted as an owner decision for T23, but see finding 1 for how it is drawn.

**Findings:**
1. `packages/ui/src/components/LayerCard/LayerCard.css:58-61` - nit. `.layer-card--current` adds
   `padding-left: 16px` only to the current card, so the name, chip and list jump 16px sideways each time the
   current layer changes during scrolling (a visible reflow on every layer boundary). Reserve the same leading
   padding on every card and only change the bar colour (for example a transparent inset shadow on
   `.layer-card`, the accent colour on the modifier), or drop the bar if the owner declines it in T23.
2. `packages/ui/src/components/LayerCard/LayerCard.css:41-45` - nit. The comment refers to "task T12" without
   naming the document; per "Reviewer instructions" item 4 write
   `specs/014-info-page/implementation-script.md, section "Worklist", task T12`.
3. `packages/ui/src/components/LayerCard/LayerCard.tsx:61, 141` - nit. `DEFAULT_LAYER_CARD_LABELS` is an exported
   mutable object (type it `Readonly<LayerCardLabels>` so a consumer cannot change the shared default), and the
   fragment key is the label text, which collides if a consumer passes two equal labels; key on the field name
   (`whatItIs`, `whyItMatters`, `questionToAsk`) instead.
