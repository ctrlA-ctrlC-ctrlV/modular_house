# Change log: T14 `BuilderChecklist`

## [2026-12-18T19:43:58+00:00] - fix(ui): address the T14 review nits in the builder checklist

**Outcome sought:** as the first entry; this entry answers the PASS-WITH-NITS review (`review-log.md`, top entry,
2026-12-18).
**Sources:** `specs/014-info-page/T14-builder-checklist/review-log.md`, findings 1 to 6;
`specs/014-info-page/design/canvas/PicPageT.dc.html` and `PicPageM2.dc.html` (checklist section padding).

### Red
- Test: new in `BuilderChecklist.test.tsx`: `renders rows as $rowDisplay at $width px` (640px block, 641px
  table-row; finding 4) and `uses the canvas section padding at $width px` (1440, 834, 390; finding 1)
- Failure seen: against the first commit's CSS the padding cases fail at 834px (`96px 40px 88px`) and 390px
  (`72px 20px 64px`); with the phone breakpoint changed to `max-width: 600px`, `renders rows as 'block' at 640 px`
  fails (`Tests  1 failed | 22 passed (23)`), so the reviewer's surviving mutation is now caught

### Green
- Files changed: `BuilderChecklist.css` (tablet padding `88px 40px 72px` and phone padding `64px 20px 72px`, as
  the canvas; full-width phone button removed, finding 2; header records the tablet canvas conflict, finding 3);
  `BuilderChecklist.tsx` (README reference names its section, finding 5); `BuilderChecklist.test.tsx` (above);
  this change log
- Passing run: `npx vitest run --project unit src/components/BuilderChecklist` (in `packages/ui`) ->
  `Tests  23 passed (23)`; `--project storybook` -> `Tests  4 passed (4)`

### Checks
- `pnpm --filter @modular-house/ui lint` and `typecheck` -> exit 0

### Deviations
- The tablet canvas (`PicPageT.dc.html`) stacks the checklist as a numbered list at 834px; the plan
  (`specs/014-info-page/plan.md`, section "3.2 New components", BuilderChecklist) and task T14 stack it only at
  640px and below. The code follows the plan, which ranks above the design files in
  `specs/014-info-page/implementation-script.md`, section "Sources of truth, in order" (finding 3).

### Open for the owner
- Tablet checklist layout: keep the table at 641-1024px (plan) or stack it as on the tablet canvas?
- Phase 6 manual pass: check the phone layout with VoiceOver on iOS Safari. If `display: block` drops the table
  semantics there, add explicit `role` attributes; where the semantics hold, the visible "Our answer: " label is
  read after the column header (finding 6).

## [2026-12-18T19:30:37+00:00] - feat(ui): add the builder checklist table with a copy-to-clipboard button

**Outcome sought:** `BuilderChecklist/BuilderChecklist.tsx`. Props: `heading`, `intro`, `rows:
ReadonlyArray<ChecklistRow>` (structurally the same as `BuilderChecklistRow` from T03), `columnLabels`,
`onCopy?: (result: 'clipboard' | 'fallback') => void`. A three-column table with `th scope="row"` for the
question; label/value pairs at 640px and below. "Copy the Checklist" writes plain text with the Clipboard API;
when that is missing or rejects, a fallback selects a hidden textarea and uses `document.execCommand('copy')`.
The label reads "Copied to clipboard" for 3s, announced politely. The rejection reason is caught as `unknown`
and never read beyond logging its type.
**Sources:** `specs/014-info-page/plan.md`, section "3.2 New components", `BuilderChecklist`, and section "3.4
Responsive layout" (typography, touch targets, focus ring); `specs/014-info-page/implementation-script.md`,
section "Worklist", task T14, and section "Typing rules" (`unknown` only for the Clipboard API's error path);
`specs/014-info-page/design/README.md`, section "Page copy outside `content.js`", Checklist;
`specs/014-info-page/design/canvas/PicPageD.dc.html` (desktop table, `.qa` styles) and `PicPageM2.dc.html`
(phone list: "1. <question>", "Our answer: ...", "Why it matters: ...").

### Red
- Test: `packages/ui/src/components/BuilderChecklist/BuilderChecklist.test.tsx` - all 18 tests (structure, copy with
  the Clipboard API, copy with the selection fallback, confirmation timing, customisation, responsive layout)
- Failure seen: `Error: Failed to import test file .../BuilderChecklist/BuilderChecklist.test.tsx` (the module
  `./BuilderChecklist` did not exist yet), `Test Files  1 failed (1)`, `Tests  no tests`
- After the first implementation, one failure in the test itself: `expected <body>…</body> to be <button …>` in
  "selects the same text in a hidden textarea when the Clipboard API is missing". `fireEvent.click` does not move
  focus as a pointer click does; the `clickCopy` helper now focuses the button before clicking.

### Green
- Files changed:
  - `packages/ui/src/components/BuilderChecklist/builder-checklist.utils.ts` (new: `ChecklistRow`,
    `ChecklistColumnLabels`, `ChecklistCopyResult`, `ChecklistCopyOutcome`, `formatChecklistText`,
    `copyPlainText` with the Clipboard API then the textarea + `execCommand('copy')` fallback,
    `describeErrorType` for the `unknown` rejection reason, injectable `CopyEnvironment`)
  - `packages/ui/src/components/BuilderChecklist/BuilderChecklist.tsx` (new: the section, table, copy button,
    3s confirmation and `role="status"` region)
  - `packages/ui/src/components/BuilderChecklist/BuilderChecklist.css` (new: canvas `.qa` table on desktop and
    tablet; numbered label/value blocks at 640px and below)
  - `packages/ui/src/components/BuilderChecklist/BuilderChecklist.stories.tsx` (new: generic car-dealer rows;
    Default, WithoutKicker, CustomLabels, Phone390)
  - `packages/ui/src/components/BuilderChecklist/BuilderChecklist.test.tsx` (new, above)
  - `packages/ui/src/index.ts` (exports the component, its types and constants, and the two helpers)
  - `specs/014-info-page/implementation-script.md` (T14 ticked, with a note)
  - `specs/014-info-page/T14-builder-checklist/change-log.md` (this file)
- Passing run: `npx vitest run --project unit src/components/BuilderChecklist` (in `packages/ui`) ->
  `Test Files  1 passed (1)`, `Tests  18 passed (18)`

### Checks
- `pnpm --filter @modular-house/ui lint` -> exit 0, no warnings
- `pnpm --filter @modular-house/ui typecheck` -> `tsc --noEmit` exit 0
- `pnpm --filter @modular-house/ui test` -> `Test Files  62 passed (62)`, `Tests  376 passed | 1 skipped (377)`
  (unit and storybook projects; the four new stories render)

### Copied text format
```
<heading>

1. <question>
<ourAnswer label>: <ourAnswer>
<whyItMatters label>: <whyItMatters>

2. ...
```
The numbering and labels match the phone layout of `PicPageM2.dc.html`. The question column label ("Ask any
builder") is not repeated in the text.

### Deviations
- Optional props beyond the task text, each with a default that leaves the listed props sufficient: `kicker`
  (the canvas shows "Compare before you buy" above the heading), `labels` (button texts, default "Copy the
  Checklist" / "Copied to clipboard", as `LayerCard` and `LayerPanel` take `labels`), `id` and `className`.
- When both copy paths fail (no Clipboard API and `execCommand` returns false or throws), the label stays "Copy
  the Checklist" and `onCopy` is not called, since its payload type has only 'clipboard' and 'fallback'. The
  helper returns 'failed' internally (`ChecklistCopyOutcome`).
- "Logging its type": the rejection reason is described by `error.name` for `Error`/`DOMException` instances
  (e.g. 'NotAllowedError') and by `typeof` otherwise; the message is never read. The test asserts that the
  message and the reason object are not passed to `console.warn`.
- The confirmation is announced through a visually hidden `role="status"` region (polite), while the button text
  changes visibly; the button itself is not a live region, so the change is announced once.
- At phone width the table keeps its markup and is restyled with `display: block`; each cell carries a label span
  ("Our answer: ", "Why it matters: ") shown only at that width, and the question number comes from a CSS counter.
  The phone canvas adds a full stop after each answer; the data has none and none is added.
- The ochre button colour reads `--brand-ochre` (fallback `#f1cc53`, canvas `--ochre`) and its hover
  `--brand-ochre-hover` (fallback `#e4bc3c`, no canvas value; a darker shade chosen for the hover state). Neither
  brand token exists yet, so the fallbacks apply.

### Open for the owner
- Hover colour of the ochre button (`#e4bc3c`) is not on the canvas; confirm or supply the token.
- Check the copy button in Safari and Firefox during the phase 6 manual pass (the Clipboard API needs a secure
  context; the fallback covers plain-HTTP previews).
