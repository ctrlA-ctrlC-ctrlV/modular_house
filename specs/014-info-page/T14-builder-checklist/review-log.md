# Review log: T14 `BuilderChecklist`

## 2026-12-18 - T14 (baseline: 2830392, reviewed: 314a0a7)

T14 - PASS-WITH-NITS - behaviour, typing and tests meet the task; mutation checks kill every behaviour break
but one breakpoint shift; spacing nits against the canvas, one unrecorded canvas/plan conflict at tablet width.

**Done when, line by line:**
- [x] Props `heading`, `intro`, `rows: ReadonlyArray<ChecklistRow>`, `columnLabels`,
  `onCopy?: (result: 'clipboard' | 'fallback') => void` - `BuilderChecklist.tsx:83-97`; `ChecklistRow` in
  `builder-checklist.utils.ts:42-51` has the same four `string` members as `BuilderChecklistRow` in
  `apps/web/src/types/how-we-build.ts:45-53`. Exported interface with JSDoc and `@default` on every optional
  member, as "Typing rules" asks.
- [x] Three-column table, `th scope="row"` for the question - `BuilderChecklist.tsx:206-238` (`thead` with three
  `th scope="col"`, `tbody` rows with `th scope="row"` + two `td`); table named by the heading through
  `aria-labelledby`. Tests "renders a table named by the heading..." and "renders one row per item..."; mutation
  "drop `scope="row"`" fails 2 tests.
- [x] Copied text format - `formatChecklistText` (`builder-checklist.utils.ts:98-111`): heading, blank line,
  "n. question" / "Our answer: ..." / "Why it matters: ..." blocks separated by blank lines, matching the
  numbering and labels of `PicPageM2.dc.html`. Test pins `EXPECTED_TEXT`; mutation "single newline between
  blocks" fails 3 tests.
- [x] Clipboard API path - `copyPlainText` (`builder-checklist.utils.ts:204-222`) calls `writeText` once and
  returns 'clipboard'; `execCommand` is not called (test asserts the spy is untouched).
- [x] Fallback when `navigator.clipboard` is undefined - `getBrowserCopyEnvironment` (`:135-145`) reports the API
  missing; `copyWithSelection` (`:154-194`) selects a fixed, transparent, read-only textarea, runs
  `execCommand('copy')`, removes the textarea and restores focus. Test records the selected text at the moment
  of the call and checks textarea removal and focus return. Mutations "drop the fallback", "keep the textarea",
  "do not restore focus" each fail.
- [x] Fallback when `writeText` rejects - catch at `:216-218` then the selection path. Mutation "return failed
  on rejection" fails 2 tests.
- [x] Rejection reason caught as `unknown`, only its type logged - `catch (reason: unknown)` and
  `describeErrorType` (`:123-128`) log `error.name` or `typeof`. Tests assert the message and the reason object
  are absent from `console.warn`; mutations "log the reason object" and "log `String(reason)`" each fail 2 tests.
- [x] "Copied to clipboard" for 3s - `BUILDER_CHECKLIST_CONFIRMATION_MS = 3000` (`BuilderChecklist.tsx:80`),
  timer restarted per copy, cleared on unmount. Fake-timer tests at 2999ms/3000ms and a restart test; mutation
  "2000ms" fails 2 tests.
- [x] Announced politely - visually hidden `role="status" aria-live="polite"` span, empty when idle
  (`BuilderChecklist.tsx:202-204`, CSS `:126-136`). Mutations "status region off" (4 failures) and "status
  region never filled" (1 failure) are caught.
- [x] `onCopy` payload - called once per successful copy with 'clipboard' or 'fallback'; not called when both
  paths fail. Mutations "always report 'clipboard'" (2 failures) and "call `onCopy` on failure" (1 failure) are
  caught.
- [x] Label/value pairs at 640px and below - `@media (max-width: 640px)` (`BuilderChecklist.css:226-310`):
  table parts `display: block`, column headers visually hidden, cell labels shown, CSS counter numbering.
  Test at 390px checks block display, stacking order, visible labels and a collapsed `thead`; mutation
  "breakpoint 300px" fails it. The exact 640px edge is not pinned (finding 4).
- [x] A story uses generic rows - `BuilderChecklist.stories.tsx:31-50` (car dealer rows), four stories render
  in the storybook project.
- [x] Tests pass - re-run below.
- [x] Plan section "3.2 New components", `BuilderChecklist` (heading, intro, button, Clipboard API with fallback,
  3s polite confirmation, `th scope="row"`, stacks under 640px, generic) - met. Plan section "3.4 Responsive
  layout" typography - body 18/30 (17/27 phone), all reading text in the title colour, button 48px tall (test
  asserts >= 44px), 2px accent `:focus-visible` ring - met.
- [x] File set per "Code and comment rules": `.tsx`, `.css`, `.stories.tsx`, `.test.tsx`, export in
  `packages/ui/src/index.ts`; documentation headers present; BEM classes all prefixed `builder-checklist`.

**Re-run by the reviewer:**
- `timeout 280 npx vitest run --project unit src/components/BuilderChecklist` (in `packages/ui`) -> 1 file,
  18 passed.
- `timeout 280 npx vitest run --project storybook src/components/BuilderChecklist` -> 1 file, 4 passed.
- `pnpm --filter @modular-house/ui lint` -> exit 0, no warnings.
- `pnpm --filter @modular-house/ui typecheck` -> `tsc --noEmit` exit 0.
- `pnpm --filter @modular-house/ui test` -> 62 files passed, 376 passed | 1 skipped (377).
- 15 mutations (edit, run the unit project, `git checkout --` the file): 14 killed, 1 survived
  (`max-width: 640px` -> `600px`, finding 4). The untracked
  `packages/ui/src/components/BuilderChecklist/__screenshots__/` folder left by the coder's red run was removed
  with the reviewer's own failure screenshots; the tree is clean apart from this log.

**Typing audit:** `any` found: none (all grep hits for "any" and "as <word>" are English prose in copy,
comments and test names). `unknown` uses: `describeErrorType(reason: unknown)` (`builder-checklist.utils.ts:123`)
and `catch (reason: unknown)` (`:216`), both the Clipboard API's rejection reason, which "Typing rules" names as
external input; narrowed with `instanceof Error | DOMException`, otherwise only `typeof`. `as` casts,
`@ts-ignore`, `@ts-expect-error`, `eslint-disable`, non-null `!`: none. Test doubles (`ClipboardDouble`,
`vi.fn<OnCopy>`) are typed against the real signatures.

**Diff audit:** `git diff --name-only 2830392 314a0a7` lists 8 files; each is named in the change log: yes.
Dependency or lockfile changes: none. No existing component changed; `index.ts` only gains exports (OCP held).

**Deviations judged:**
- Optional `kicker`, `labels`, `id`, `className` - accepted; each defaults so the listed props suffice, and
  `labels` follows the `LayerCard`/`LayerPanel` pattern. The canvas shows the kicker.
- No `onCopy` and no confirmation when both paths fail - accepted; the payload type has no failure member and
  "Copied" would be false.
- Logging `error.name` for `Error`/`DOMException` - accepted; the name is the error's type, the message is never
  read, and tests prove it.
- Separate hidden `role="status"` region - accepted; avoids double announcement from a live button.
- Phone layout by restyling the table, no added full stops - accepted, with the screen reader nit in finding 6.
- `--brand-ochre` / `--brand-ochre-hover` fallbacks - accepted; the hover shade is correctly left open for the
  owner.

**Findings:**
1. `packages/ui/src/components/BuilderChecklist/BuilderChecklist.css:228` and `:213` - nit - section padding
   does not match the canvas. Phone is `72px 20px 64px`; `PicPageM2.dc.html` has `64px 20px 72px` (top and
   bottom swapped). Tablet is `96px 40px 88px`; `PicPageT.dc.html` has `88px 40px 72px`. Fix: use the canvas
   values.
2. `packages/ui/src/components/BuilderChecklist/BuilderChecklist.css:241-243` - nit - the copy button is
   `width: 100%` at phone width; the canvas checklist button has no `block` attribute (only the quote section's
   button does). Fix: drop the rule, or keep it and record it as a deviation in the change log.
3. `specs/014-info-page/design/canvas/PicPageT.dc.html` vs `specs/014-info-page/plan.md`, section "3.2 New
   components", `BuilderChecklist` - nit - the tablet canvas already shows the checklist as the stacked
   numbered list, while the plan and the task say "under 640px" / "at 640px and below". The implementation
   correctly follows the higher source (plan), but the conflict is not recorded. Fix: note it under
   "Deviations" and "Open for the owner" in the change log, so the owner confirms the table at 641-1024px.
4. `packages/ui/src/components/BuilderChecklist/BuilderChecklist.test.tsx:351` - nit - the phone layout is
   tested only at 390px, so moving the breakpoint to 600px still passes. Fix: add viewport cases at 640px
   (stacked) and 641px (table).
5. `packages/ui/src/components/BuilderChecklist/BuilderChecklist.tsx:73` - nit - the reference
   "(specs/014-info-page/design/README.md)" names no section. Fix: add `section "Page copy outside
   \`content.js\`", Checklist`, as the file header already does.
6. `packages/ui/src/components/BuilderChecklist/BuilderChecklist.css:251-259` and `BuilderChecklist.tsx:228,232` -
   nit - at phone width `display: block` on the table, rows and cells can drop table semantics in WebKit
   (VoiceOver on iOS), and where semantics are kept the visible "Our answer: " label is read after the column
   header that already says "Our answer". Fix: add a VoiceOver/Safari check of the phone table to "Open for the
   owner" for the phase 6 manual pass; if semantics are lost, restore them with explicit `role` attributes and
   mark the cell labels `aria-hidden="true"`.
