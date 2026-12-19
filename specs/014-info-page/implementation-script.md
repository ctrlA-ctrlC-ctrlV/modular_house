# AI implementation script: How We Build page (`/how-we-build`)

> Owner: fill in the Owner inputs, set the SESSION GOAL, then paste this whole file into a new chat.
> Run one phase per chat. The worklist below keeps the progress.

---

**SESSION GOAL:** Phase 1

You are implementing `specs/014-info-page/plan.md` (the How We Build page) in this monorepo
(`apps/web`, `apps/api`, `packages/ui`) on branch `014-info-page`. Work only on the phase in the SESSION
GOAL, one task at a time, in the order given. Every task is test-first: a failing test, the smallest
change that makes it pass, then a tidy-up with the tests still green.

This script replaces Batch D of `specs/014-info-page/fixing_old_bugs/agent-implementation-prompt.md`
(section "Worklist", "Batch D: the info page"). Plan section "Summary" records that the How We Build
page supersedes the planning-permission page assumed there. Tasks D1, D3 and D4 of that batch are carried
over below as T01, T20 and T22.

## Owner inputs

Never guess a blank value. A blank input blocks only the tasks listed beside it.

- **Canvas copy export** (blocks T03, T04, T14 and T15 wording):
  `specs/014-info-page/design/canvas/content.js`, with the rest of the page copy in
  `specs/014-info-page/design/canvas/PicPageD.dc.html`. Read `specs/014-info-page/design/README.md`
  first: it maps every canvas field to the data model.
- **Exported layer drawings** (blocks T06): `specs/014-info-page/design/drawings/` (foundation WebP
  final; wall and roof SVG drafts). See the README, section "Asset notes for T06 and T16".
- **Hero photograph** (blocks T16 image only): `specs/014-info-page/design/hero/info_page_hero.jpeg`
  (2972x1280, supplied by the owner on 2026-12-18).
- **How "Get a Free Quote" works** (settles plan section 8, "Open Before Launch", fourth bullet):
  open the quick enquiry form that `/garden-rooms` and `/house-extensions` use today
  (`EnquiryFormModal`), not a link to `/contact`. Decided by the owner on 2026-12-18. See "Decisions
  already made" item 7.

## Sources of truth, in order

1. This file: the owner inputs, the worklist and the rules.
2. `specs/014-info-page/plan.md`: scope, design and behaviour. Section names are quoted in each task.
3. `specs/014-info-page/design/README.md` and the files it lists: copy, order, markers, display rules
   and assets, taken from the design canvas.
4. `specs/014-info-page/fixing_old_bugs/codebase-questions.md`: where things live, especially
   "Q7. Where do prices and floor plans come from?", "Q13. What does adding a public page involve?" and
   "Q14. Which components could an info page reuse?". Line numbers may have moved.
5. `specs/014-info-page/fixing_old_bugs/improvement-plan.md`: sections "2. Correct the prices given to
   Google" and "4. Build the info page", for the decisions this page inherits.
6. `.docs/COMMIT_CONVENTION.md`: commit types, as narrowed by the commit rule below.

If two sources conflict, or the code no longer matches the plan, stop and ask. The conflicts already found
are settled in "Decisions already made" below and must not be re-opened.

## Decisions already made

These settle points where `plan.md` and the current code disagree. Each task that is affected says so.

1. **Where the explorer types live.** Plan section "1. Data Model" places `BuildPart`, `BuildLayer`,
   `LayerOptionGroup` and `LayerIllustration` in `apps/web/src/types/how-we-build.ts`. The UI package
   cannot import from `apps/web`, so these four interfaces are owned by `packages/ui`
   (`packages/ui/src/components/LayerExplorer/layer-explorer.types.ts`) and exported from
   `packages/ui/src/index.ts`. `apps/web/src/types/how-we-build.ts` holds only the page-level types that
   must stay free of `@modular-house/ui` (hero copy, intro copy, checklist row).
2. **Files read by the build scripts stay free of the UI package.** `routes-metadata.ts` is
   type-checked by `apps/web/tsconfig.node.json`, which cannot resolve `@modular-house/ui`. The commit
   `9953b1e` ("type-check the house extension FAQs without the built UI package") moved FAQ data into
   `apps/web/src/data/house-extension-faqs.ts` for this reason. The builder checklist therefore lives in
   its own UI-free file, `apps/web/src/data/how-we-build-checklist.ts`, and is added to
   `tsconfig.node.json`.
3. **`partLabel` is derived, not stored.** Plan section "1. Data Model" lists `partLabel` on
   `BuildPart` but describes it as "derived, not hand-typed". It is computed by a helper and is not a
   data field.
4. **Part ids keep autocomplete without collapsing to `string`.** The plan's
   `'foundation' | 'wall' | 'roof' | string` reduces to `string`. Use
   `type KnownBuildPartId = 'foundation' | 'wall' | 'roof'` and
   `type BuildPartId = KnownBuildPartId | (string & {})`.
5. **Hooks are colocated.** `packages/ui/src/hooks/` does not exist. Hooks live beside the component that
   owns them, as `packages/ui/src/components/PromoBanner/useCountdown.ts` does.
6. **UI tests run in a real browser.** `packages/ui/vite.config.ts` runs `src/**/*.test.{ts,tsx}` in
   Vitest browser mode (Playwright, Chromium). `apps/web` tests run in jsdom with the mocks in
   `apps/web/src/test/setup.ts` (which already stubs `IntersectionObserver` and `matchMedia`).
7. **The quote button opens the quick enquiry form.** "Get a Free Quote" opens `EnquiryFormModal`
   (`packages/ui/src/components/EnquiryFormModal/`) with the picked size already in "Preferred Room
   Size". The page submits it the way `apps/web/src/routes/GardenRoom.tsx` does
   (`handleEnquirySubmit`): `apiClient.submitEnquiry` with `preferredProduct: 'Garden Room'`, the room
   size in `message` ("Preferred room size: ..."), and `sourcePage: 'how-we-build'`. This replaces the
   `/contact?product=...` link in plan section "3.2 New components", `SizeQuotePicker`, so no contact
   slug is needed. Two consequences:
   - The API accepts only `contact`, `landing`, `garden-room`, `configurator` and `bespoke` as
     `sourcePage` (`SOURCE_PAGE_OPTIONS` in `apps/api/src/types/submission.ts`). `how-we-build` must be
     added (T05A). The same list rejected `house-extensions`, which
     `apps/web/src/routes/HouseExtension.tsx` sends (confirmed on 2026-12-18 by running the schema:
     "Invalid enum value"). That was fixed separately on branch `fix/house-extension-enquiries`
     (commit `d5d6700`); T05A builds on it.
   - `EnquiryFormModal` has no way to pre-fill a field. It gains one optional prop (T05B).
8. **Canvas keys are mapped, not copied.** The canvas names its parts `floor`, `walls` and `roof`; the
   page uses `foundation`, `wall` and `roof` (plan section "1. Data Model"). Layer ids keep the canvas
   form `<canvas part>-<id>` (`floor-block`, `walls-frame`, `roof-epdm`), as PicSpec section 03 "Deep
   links" names them. The full field map is in `specs/014-info-page/design/README.md`, section "Mapping
   `content.js` to the data model".
9. **Progress fills up to the current position.** The canvas fills every segment from 1 to the current
   position, not only the current one (`design/README.md`, section "Display rules from the canvas").
10. **Wall and roof drawings stay SVG.** They are vector drafts of about 10 to 15KB. Plan section "2.
    Assets" asks for AVIF and WebP, but `LayerIllustration` accepts any `src` (plan, "Design
    Principles", item 1), so they are served as SVG. Only the foundation WebPs are recompressed.

## Start of session

1. Run `git status` and check the branch. `CLAUDE.md` and `.claude/settings.json` may hold the owner's
   uncommitted changes: leave them alone and never commit them. If anything else is uncommitted, stop
   and report it.
2. Find the first unticked task in your phase and check that its owner inputs are filled in.
3. Use `graphify query "<question>"` to locate code before searching or reading files, and
   `graphify explain "<symbol>"` for a single component or hook. Read raw files only for lines the graph
   has already located. Put this rule in the prompt of any subagent that explores code.
4. State the phase in two or three lines, then begin.

## For each task

1. **Create the task folder** `specs/014-info-page/<task id>-<slug>/`, using the folder name printed
   beside the task (for example `specs/014-info-page/T07-layer-tabs/`). Create `change-log.md` from the
   template in "Log templates" before writing any code. Leave `review-log.md` to the reviewer.
2. **Red.** Write the test listed under "Tests first". Run it and confirm it fails for the expected
   reason (a missing export or a wrong value, not a syntax error). Paste the failing line into the change
   log.
3. **Green.** Make the smallest change that passes. Run the test again and paste the passing summary.
4. **Refactor.** Tidy names and comments with the tests still green.
5. Run lint, typecheck and the tests of every package you changed.
6. Tick the box only when every "Done when" line is met. Add a `> note:` line below it for any deviation,
   and record the same deviation in the change log.
7. Commit the task by itself, including the ticked box and its task folder, following the commit rule.
8. Hand the task to the reviewer (see "Reviewer instructions"). Start the next task only when the
   reviewer's verdict is PASS or PASS-WITH-NITS. A FAIL is fixed in the same task folder, with a new
   change-log entry.

## Typing rules

- Every component prop set is an exported `interface` named `<Component>Props`, with a JSDoc line on
  every member and `@default` on every optional member, matching
  `packages/ui/src/components/StatsBar/StatsBar.tsx` ("SECTION 1: TYPE DEFINITIONS").
- Every hook has an exported options interface and an exported result interface.
- Callback props have explicit parameter types, for example
  `onTabChange?: (partId: BuildPartId) => void`. Event payloads are interfaces, not inline objects.
- Never use `any`, in code or in tests. Do not silence the type checker with `as` casts, `@ts-ignore`,
  `@ts-expect-error` or non-null `!`, except a test double that is typed against the real interface.
- Use `unknown` only for data from outside the program, then narrow it with a type guard before use.
  On this page that means: `window.location.hash` (typed `string`, but treated as untrusted input and
  matched against known ids before use) and anything read from the Clipboard API's error path. Data
  files, props and analytics payloads are fully typed and never `unknown`.
- Data constants are `ReadonlyArray<T>` or `readonly T[]`, named in `SCREAMING_SNAKE_CASE`.
- Use the existing `LinkRenderer` pattern (see `HeroWithSideText.tsx`, `renderLink`) for router links;
  the UI package must not import `react-router-dom` components directly in the new components.

## Code and comment rules

- Follow plan section "Design Principles" items 1 to 4: data through props, analytics as injected
  callbacks, `LayerIllustration` descriptors, reuse before create, no emoji, BEM classes with the
  component prefix (`layer-explorer__panel`).
- Every new file opens with a documentation header (purpose, layout, architecture, extension points),
  matching `apps/web/src/routes/HouseExtension.tsx`. Comments are factual and written for a
  graduate-level developer: no first person, no conversational or directive phrasing.
- Each new UI component ships `.tsx`, `.css`, `.stories.tsx`, `.test.tsx` and an export in
  `packages/ui/src/index.ts` (plan section "3.2 New components").

## Commit rule

- One line: `type(scope): summary`. Use the types in `.docs/COMMIT_CONVENTION.md` (section "Type"),
  keep it to 100 characters, start the summary in lower case, no full stop.
- No body and no footer. This includes `Co-Authored-By` and "Generated with" lines, and it overrides any
  default attribution setting.
- Stage files by name. Never use `git add .` or `git add -A`.
- Do not push, and do not rewrite existing commits unless the owner asks.
- Scopes: `ui` for `packages/ui`, `web` for `apps/web`, `ci` for workflows, `014-info-page` for the
  task folders when committed alone.

Example: `git commit -m "feat(ui): add the layer tabs with the WAI-ARIA keyboard model"`

## Log templates

### `specs/014-info-page/<task folder>/change-log.md` (written by the coder)

Keep the newest entry on top. One entry per working session on the task, including fixes after a FAIL.

```markdown
# Change log: <task id> <task title>

## [<ISO 8601 time with offset>] - <commit message>

**Outcome sought:** <the task's "Outcome" line, copied>
**Sources:** <documents and sections used, e.g. plan.md, section "3.2 New components", LayerTabs>

### Red
- Test: `<path>` - `<test name>`
- Failure seen: `<the assertion line from the runner>`

### Green
- Files changed: `<path>` (<one-line reason>), ...
- Passing run: `<command>` -> `<summary line>`

### Checks
- `<command>` -> <result>

### Deviations
- <what differs from the task text, and why; "none" if none>

### Open for the owner
- <question or manual check; "none" if none>
```

### `specs/014-info-page/<task folder>/review-log.md` (written by the reviewer)

Same format as `specs/013-panel-phase-2/review-log.md`: newest entry on top, a one-line verdict, then
detail.

```markdown
# Review log: <task id> <task title>

## <YYYY-MM-DD> - <task id> (baseline: <commit before the task>, reviewed: <task commit>)

<task id> - <PASS | PASS-WITH-NITS | FAIL> - <fragment summarising the verdict>

**Done when, line by line:**
- [x] <line> - <evidence: command run and result, or file and line>

**Re-run by the reviewer:** `<command>` -> <result>

**Typing audit:** `any` found: <none | locations>. `unknown` uses: <none | each one and why it is
external input>.

**Diff audit:** `git diff --name-only <baseline> <task commit>` lists <n> files; each is named in the
change log: <yes | no, list>. Dependency or lockfile changes: <none | list>.

**Findings:** <numbered list with file:line, severity (blocking | nit), and the fix asked for>
```

## Reviewer instructions

Run the review in a fresh chat (or a separate agent), not in the coder's session.

1. Read the task in this file and its `change-log.md`. Do not trust the change log's claims: re-run the
   tests named under "Tests first" and the checks, and confirm that each test fails if the change is
   reverted (revert locally, run, restore).
2. Check every "Done when" line against evidence and write the verdict in `review-log.md`.
3. Audit typing: `git diff <baseline> <commit> | grep -nE "\bany\b|as unknown as|@ts-(ignore|expect-error)"`
   and justify or reject every hit against "Typing rules".
4. Check that every document reference in new files and logs names the document, its directory and its
   section.
5. Commit only the review log: `docs(014-info-page): review <task id>`.

## Worklist

Tasks are numbered in the order to run them. The step of plan section "7. Task Order" that each task
belongs to is shown in brackets. T01 runs first, ahead of plan step 6, because it guards every later
routing change.

### Phase 1: data and guard rails (plan steps 1 and 2)

- [x] **T01. Every listed route has a component.** Folder: `T01-route-coverage-guard`. [step 6, done
  first as a guard]
  Sources: plan section "6. Testing", "Route" bullet; `fixing_old_bugs/codebase-questions.md`, "Q13.
  What does adding a public page involve?" ("Main risk"); `fixing_old_bugs/agent-implementation-prompt.md`,
  task D1.
  Outcome: a test that compares `routesMetadata` paths (apart from `*`) with the keys of `componentMap`
  in `apps/web/src/route-config.tsx`, so a page that is listed but not mapped can no longer ship as a
  200 "not found" page.
  Tests first: `apps/web/src/test/routes/route-coverage.test.tsx`. Prove it can fail by removing one
  entry from a copy of the map inside the test (do not edit `route-config.tsx` to prove it).
  Done when: the test passes on the current code, and the failure case in the test shows the missing
  path by name.
  > note: `componentMap` is now exported (read-only) from `route-config.tsx`; the comparison helper lives
  > in the test. See `T01-route-coverage-guard/change-log.md`.

- [x] **T02. Explorer types and pure helpers in the UI package.** Folder: `T02-explorer-types`. [step 1]
  Sources: plan section "1. Data Model"; this file, "Decisions already made" items 1, 3 and 4.
  Outcome: `packages/ui/src/components/LayerExplorer/layer-explorer.types.ts` exports
  `KnownBuildPartId`, `BuildPartId`, `LayerIllustration`, `LayerOptionGroup`, `BuildLayer` and
  `BuildPart` (without `partLabel`), and `layer-explorer.utils.ts` exports pure helpers:
  `getMarkerNumber(marker: string): string` ('1A' -> '1'), `getProgressSegments(layers): number`
  (distinct numeric markers), `getSegmentIndex(layers, layerId): number` and
  `formatPartLabel(index: number, total: number): string` ('Part 1 of 3'). All are exported from
  `packages/ui/src/index.ts`.
  Tests first: `layer-explorer.utils.test.ts` covering plain markers, A/B markers sharing one segment,
  and a part with no option groups.
  Done when: the Wall shape (9 positions, A/B at 1, 2 and 9) gives 9 segments; `pnpm --filter
  @modular-house/ui typecheck` passes.
  > note: `BuildPart` also has a required `summary` field (needed by T04 and T12); `getSegmentIndex` and
  > `formatPartLabel` use zero-based indices. See `T02-explorer-types/change-log.md`.

- [x] **T03. Builder checklist data, free of the UI package.** Folder: `T03-builder-checklist-data`.
  [step 1]
  Sources: plan section "1. Data Model" (last paragraph, `BUILDER_CHECKLIST`); plan section "4. Page and
  Routing" (`FAQPage` built from the checklist); this file, "Decisions already made" item 2.
  Outcome: `apps/web/src/types/how-we-build.ts` exports `BuilderChecklistRow`
  (`id`, `question`, `ourAnswer`, `whyItMatters`) and the page copy types (`HowWeBuildHeroCopy`,
  `HowWeBuildIntroCopy`), with no imports from `@modular-house/ui`.
  `apps/web/src/data/how-we-build-checklist.ts` exports `BUILDER_CHECKLIST` (9 rows, copied word for
  word from the `checklist` array in `specs/014-info-page/design/canvas/content.js`; each row is
  `[question, ourAnswer, whyItMatters]`, and the `id` is a slug written for this file, e.g.
  `frame-material`). The checklist heading, intro, button and column labels are page copy for T17
  (`design/README.md`, section "Page copy outside `content.js`", "Checklist"). Both files are added to
  `apps/web/tsconfig.node.json` "include", with its header comment updated.
  Tests first: `apps/web/src/data/__tests__/how-we-build-checklist.test.ts`: 9 rows, unique ids, no
  empty field, no field that still contains placeholder text such as "TODO" or "Lorem".
  Done when: `pnpm --filter @modular-house/web typecheck` (which runs both tsconfigs) passes.
  > note: the canvas uses straight apostrophes in `checklist`, so the data keeps them; the hero image source
  > is left to T16. See `T03-builder-checklist-data/change-log.md`.

- [x] **T04. Page data and data-integrity tests.** Folder: `T04-how-we-build-data`. [step 1]
  Needs: canvas copy export.
  Sources: plan section "1. Data Model" ("Data rules" and "Other data in the same file");
  `specs/014-info-page/design/README.md`, sections "Mapping `content.js` to the data model" (part ids,
  layer fields, order and markers) and "Page copy outside `content.js`" (hero, stats, intro);
  `design/canvas/content.js` for the layer text; this file, "Decisions already made" item 8.
  Outcome: `apps/web/src/data/how-we-build-data.ts` exports `HOW_WE_BUILD_PARTS:
  ReadonlyArray<BuildPart>` (Foundation 8 layers, markers 1 to 8; Wall 12 layers in 9 positions, with
  1A/1B, 2A/2B and 9A/9B option groups and the chips given in the README; Roof 7 layers, markers 1 to
  7), `HOW_WE_BUILD_HERO`, `HOW_WE_BUILD_STATS` (values and labels from the README, typed as the UI
  package's `StatItem`) and `HOW_WE_BUILD_INTRO`. Text is copied word for word, including typographic
  apostrophes and dashes. Each part also carries its summary sentence (`tabs.<key>.sum`; the wall uses
  the README's 212mm sentence). Illustration paths point to
  `/resource/how-we-build/{part id}/{layer id}.{webp | svg}` (WebP for foundation, SVG for wall and
  roof, `-ab` drawings for A/B layers); the files arrive in T06. Alt text follows the README rule.
  Tests first: `apps/web/src/data/__tests__/how-we-build-data.test.ts`: layer counts per part (8, 12,
  7) and positions per part (8, 9, 7); part ids are `foundation`, `wall`, `roof` in that order; marker
  order matches the README exactly; markers unique within a part; both members of an option group share
  the numeric marker; every layer has exactly one of `thicknessMm` or `tag`; layer ids unique across the
  page (they are DOM ids) and equal to the canvas `highlight` keys; four stats with the README's values;
  progress segments per part equal the positions (using T02's helper); a spot check of three layers'
  text against `content.js` (read the file in the test with `fs`, not by importing it).
  Done when: all of the above pass. Illustration existence is not tested yet (T06).
  > note: illustration `width`/`height` are set from the drawings now; option group ids are named in the
  > change log. See `T04-how-we-build-data/change-log.md`.

- [x] **T05. Quote sizes derived from the product catalogue.** Folder: `T05-quote-sizes-selector`.
  [step 1]
  Sources: plan section "1. Data Model" ("Sizes and prices are not duplicated"); `fixing_old_bugs/
  improvement-plan.md`, section "2. Correct the prices given to Google"; `fixing_old_bugs/
  codebase-questions.md`, "Q7. Where do prices and floor plans come from?"; this file, "Decisions
  already made" item 7.
  Outcome: `selectQuoteSizes()` in `apps/web/src/data/how-we-build-sizes.ts` returns
  `ReadonlyArray<QuoteSize>` (`id` = product slug, `name`, `areaM2`, `priceCents`, `inStock`) from
  `CONFIGURATOR_PRODUCTS`, in catalogue order, plus `formatRoomSizeLabel(size)` returning the text put
  into the form's "Preferred Room Size" field, e.g. "The Studio (25m²)". The default size is
  `studio-25` (`design/README.md`, "Page copy outside `content.js`", Quote).
  Tests first: `apps/web/src/data/__tests__/how-we-build-sizes.test.ts`: one size per product; name,
  area and price equal the product data; the default id exists; the room size label format.
  Done when: changing a product price makes no How We Build test fail except by design (the size picker
  follows the catalogue), and no price literal appears in any How We Build file.
  > note: `selectQuoteSizes` takes an optional product list; `QuoteSize` lives in
  > `apps/web/src/types/how-we-build.ts`. See `T05-quote-sizes-selector/change-log.md`.

- [x] **T05A. The enquiry API accepts the House Extensions and How We Build pages.** Folder:
  `T05A-enquiry-source-pages`. [prerequisite for step 6]
  Sources: this file, "Decisions already made" item 7; `apps/api/src/types/submission.ts`
  (`SOURCE_PAGE_OPTIONS`); `apps/web/src/routes/HouseExtension.tsx` (`handleEnquirySubmit`).
  Already done for `house-extensions`: commit `d5d6700` on branch `fix/house-extension-enquiries`
  ("fix(api): accept enquiries from the house extensions quick form", made from `main` on 2026-12-18).
  It adds the value to `SOURCE_PAGE_OPTIONS` and two tests in
  `apps/api/tests/contract/submissions.enquiry.spec.ts` (the value is accepted; an unknown value still
  returns 400). If `git log --oneline --grep "house extensions quick form"` finds nothing on this branch,
  cherry-pick `d5d6700` first and record it in the change log.
  Outcome: `SOURCE_PAGE_OPTIONS` also includes `how-we-build`. No other code enumerates the list
  (checked on 2026-12-18: only `bespoke` and `configurator` are compared by value, in
  `apps/api/src/services/submissions.ts`), and the database column is `VarChar(50)`, so no migration is
  needed.
  Tests first: next to the `house-extensions` test in `submissions.enquiry.spec.ts`, the same test with
  `sourcePage: 'how-we-build'` and `preferredProduct: 'Garden Room'`; it must fail with 400 before the
  change.
  Done when: the test passes with the API suite run as in "Checks before finishing a phase".

- [x] **T05B. `EnquiryFormModal` can open with a room size filled in.** Folder:
  `T05B-enquiry-modal-initial-values`. [prerequisite for step 6]
  Sources: this file, "Decisions already made" item 7; `packages/ui/src/components/EnquiryFormModal/
  EnquiryFormModal.tsx` (`EnquiryFormModalProps`, `INITIAL_FORM_DATA`).
  Outcome: one optional prop, `initialValues?: Partial<Pick<EnquiryFormData, 'roomSize'>>`, applied
  each time the modal opens. Without it, behaviour is unchanged for `/garden-rooms` and
  `/house-extensions`. The field stays editable. The component gains its first `.test.tsx`.
  Tests first: without `initialValues` the field is empty on open; with it the field shows the value;
  closing and reopening with a different value shows the new value; the submitted payload carries the
  value the visitor leaves in the field.
  Done when: tests pass, and the change log confirms `GardenRoom.tsx` and `HouseExtension.tsx` needed no
  change.
  > note: one extra test (an edit survives a parent re-render); values are merged into the form state.
  > See `T05B-enquiry-modal-initial-values/change-log.md`.

- [x] **T06. Layer drawings exported and checked.** Folder: `T06-layer-drawings`. [step 2]
  Needs: exported layer drawings.
  Sources: plan section "2. Assets"; `specs/014-info-page/design/README.md`, sections "Folder contents"
  and "Asset notes for T06 and T16"; this file, "Decisions already made" item 10.
  Outcome: the 8 foundation drawings from `specs/014-info-page/design/drawings/foundation/` (about
  200KB each, 1920x1080) become AVIF and WebP at 1x and 2x for the reserved box widths, each under
  150KB, in `apps/web/public/resource/how-we-build/foundation/`, produced with `pnpm --filter
  @modular-house/web optimise:images` (`apps/web/scripts/optimise-images.ts`) or an extension of it.
  The wall SVGs (12, plus the 6 `-ab` versions) and roof SVGs (7) are copied unchanged to
  `.../how-we-build/wall/` and `.../how-we-build/roof/`, keeping their file names. `srcSet` is added
  to the foundation `LayerIllustration` entries; `width` and `height` of SVG entries come from each
  SVG's `viewBox`.
  Tests first: extend `how-we-build-data.test.ts`: every illustration `src` and every `srcSet` entry
  exists under `apps/web/public`; every file is under 150KB; `width` and `height` match the file
  (image header for WebP, `viewBox` for SVG); every A/B layer points to an `-ab` drawing.
  Done when: the tests pass, and the change log lists each source file used. Record under "Open for the
  owner" that the wall and roof drawings are drafts (plan section 8, second bullet).
  > note: exported by a new `export:drawings` script (sibling of `optimise-images.ts`) at 640x360 and
  > 1280x720; foundation `width`/`height` now 640x360. See `T06-layer-drawings/change-log.md`.

### Phase 2: explorer components and hooks (plan steps 3 and 4)

All Phase 2 work is in `packages/ui/src/components/`. Tests run in Chromium (see "Decisions already
made" item 6). Run `pnpm --filter @modular-house/ui test` and `pnpm --filter @modular-house/ui lint`.

- [x] **T07. `LayerTabs`.** Folder: `T07-layer-tabs`.
  Sources: plan section "3.2 New components", `LayerTabs`; section "3.4 Responsive layout"
  (tab heights).
  Outcome: `LayerTabs/LayerTabs.tsx` with `LayerTabsProps` (`tabs: ReadonlyArray<{ id: BuildPartId;
  label: string; controlsId: string }>`, `activeId`, `onSelect`, `ariaLabel`). A `role="tablist"` of
  `role="tab"` buttons with `aria-selected`, `aria-controls`, roving `tabIndex`; Left/Right wrap,
  Home/End jump; selection follows focus. 52px tall, 48px at 640px and below; selected tab changes its
  fill colour, not only an underline.
  Tests first: ARIA attributes; only the active tab has `tabIndex=0`; each key moves focus and calls
  `onSelect` with the right id; wrapping at both ends; computed height at 1440px and 390px viewports.
  Done when: tests pass and a story shows three tabs with the active state.
  > note: `LayerTabItem` exported; optional `className`; fixed heights. See `T07-layer-tabs/change-log.md`.

- [x] **T08. `LayerCard`.** Folder: `T08-layer-card`.
  Sources: plan section "3.2 New components", `LayerCard`; section "3.4 Responsive layout"
  (typography).
  Outcome: `LayerCard/LayerCard.tsx` renders one `article` with `id={layer.id}`, an `h3` "<marker>.
  <name>", "<n>mm" or the tag, the option chip when present, and a `dl` with "What it is", "Why it
  matters to you", "Question to ask any builder". `scroll-margin-top` reads the CSS custom property
  `--layer-explorer-scroll-offset`. Props: `layer: BuildLayer`, `isCurrent: boolean`.
  Tests first: thickness shown as "90mm" and tag shown only without thickness; chip rendered only with
  an option group; `dl` has three `dt`/`dd` pairs in order; `isCurrent` sets `aria-current="true"` and a
  BEM modifier; `scroll-margin-top` resolves from the custom property.
  Done when: tests pass and stories cover a plain layer, a tagged layer and an A/B option.
  > note: optional `labels` and `className` props; current-layer accent bar. See `T08-layer-card/change-log.md`.

- [x] **T09. `useDwell`.** Folder: `T09-use-dwell`.
  Sources: plan section "3.3 New hooks", `useDwell`; section "5. Analytics" (`layer_view`, 1s, once
  per layer per page view).
  Outcome: `LayerExplorer/useDwell.ts`, `useDwell<T extends string>(value: T | null, ms: number,
  callback: (value: T) => void): void`. Fires once per distinct value after it stays unchanged for
  `ms`; never fires twice for the same value in one mount; cancels on change and on unmount.
  Tests first (fake timers): fires after `ms`; does not fire if the value changes first; does not
  fire again when the value returns; no call after unmount.
  Done when: tests pass.
  > note: positional signature kept; `UseDwellCallback<T>` exported, no options or result interface. See
  > `T09-use-dwell/change-log.md`.

- [x] **T10. `useHashSelection`.** Folder: `T10-use-hash-selection`.
  Sources: plan section "3.3 New hooks", `useHashSelection`; section "3.2 New components",
  `LayerExplorer` (hash bullet).
  Outcome: `LayerExplorer/useHashSelection.ts`. Options: `parts: ReadonlyArray<BuildPart>`,
  `defaultPartId`. Result: `activePartId`, `selectPart(id)`, `initialLayerId` (set when the hash named a
  layer). Reads `window.location.hash` once on mount as untrusted input, narrows it with a type guard
  against known part and layer ids, and writes the part id back with `history.replaceState` (no new
  history entries, no scroll). Safe when `window` is undefined (prerender).
  Tests first: `#wall` selects Wall; `#walls-frame` selects Wall and returns that layer id; an unknown
  or malformed hash (`#<script>`, `#`, empty) falls back to the default; `selectPart` updates the hash
  without adding history; rendering with `renderToString` does not throw.
  Done when: tests pass.
  > note: unit test project pre-bundles `react-dom/server`; scrolling left to T13. See
  > `T10-use-hash-selection/change-log.md`.

- [x] **T11. `useCurrentLayer`.** Folder: `T11-use-current-layer`.
  Sources: plan section "3.3 New hooks", `useCurrentLayer`.
  Outcome: `LayerExplorer/useCurrentLayer.ts`. Options: `layerIds`, `panelRef`, and an optional
  `createObserver` factory (defaults to `IntersectionObserver`) so tests and future scrolling models can
  replace it. Root margin is the bottom edge of the sticky panel. Current layer is the last one whose
  heading has passed that edge; at the end of the list the last layer is current; with nothing passed,
  the first layer is current. Result: `{ currentLayerId, index }`. Observers disconnect on unmount and
  when `layerIds` change.
  Tests first: with a fake observer, drive entries and assert the current id; end-of-list rule; reset
  on new `layerIds`; disconnect on unmount. One test uses the real `IntersectionObserver` in Chromium
  with a scrolled fixture.
  Done when: tests pass.
  > note: end of list = last card fully visible below the edge; positions and edge measured live on each
  > observer entry and scroll frame. See `T11-use-current-layer/change-log.md`.

- [x] **T12. `LayerPanel`.** Folder: `T12-layer-panel`.
  Sources: plan section "3.2 New components", `LayerPanel`; section "3.4 Responsive layout" (panel
  column).
  Outcome: `LayerPanel/LayerPanel.tsx`. Props: `part: BuildPart`, `partIndex`, `partCount`,
  `currentLayer: BuildLayer`, `renderIllustration?: (illustration: LayerIllustration) => ReactNode`
  (default renders `<picture>` with AVIF and WebP sources when `srcSet` is present, otherwise a plain
  `<img>` for SVG, always with reserved `width`/`height`). Shows title, lead and part summary, layer
  count, `formatPartLabel`, "Now reading: <marker>. <name>" in an `aria-live="polite"` region updated
  only after 500ms without change, and a segmented progress bar (T02 helpers) filled from position 1
  to the current position ("Decisions already made" item 9). 200ms
  cross-fade between drawings, none under `prefers-reduced-motion`. A sentinel and observer add the
  `layer-panel--overlaid` modifier (shadow-overlay token, 300ms fade) once the list scrolls beneath.
  The panel writes its measured height to `--layer-explorer-scroll-offset` for T08.
  Tests first: live region text changes only after 500ms and only once for rapid changes; progress
  fills segment 1 for both '1A' and '1B', and segments 1 to 5 for marker '5'; reduced-motion class under
  an emulated media query; the SVG path renders an `<img>` and the WebP path a `<picture>`;
  custom `renderIllustration` replaces the default; reserved box keeps its size while the image loads.
  Done when: tests pass.
  > note: optional `header`, `labels`, `className`; split visible and announced "Now reading"; offset written
  > on the parent element. See `T12-layer-panel/change-log.md`.

- [x] **T13. `LayerExplorer`.** Folder: `T13-layer-explorer`.
  Sources: plan section "3.2 New components", `LayerExplorer`; section "3.4 Responsive layout";
  section "2. Assets" (last bullet, preload).
  Outcome: `LayerExplorer/LayerExplorer.tsx` composes T07, T08, T12 and hooks T09 to T11. Props:
  `parts`, `initialPartId?`, `stickyTopOffset: { desktop: number; phone: number }` (64 and 56),
  `onTabChange?`, `onLayerView?`, `onReachedEnd?`, `renderIllustration?`. Owns only `activePartId` and
  `currentLayerId`. A tab change swaps panel and list, jumps (no smooth scroll) to the top of the panel
  and makes layer 1 current. `onLayerView` fires through `useDwell` at 1000ms; `onReachedEnd` fires once
  per part per mount. The next layer's drawing is preloaded when the current layer changes. At 640px and
  below the part summary is the first list item.
  Tests first: tab change resets to layer 1 and calls `onTabChange` once; `#roof` on mount opens Roof;
  each callback's payload type and count; preload `<link>` or `Image` request for the next drawing;
  phone layout order at 390px.
  Done when: tests pass, and stories exist for each part at 1440, 834 and 390 widths (plan section
  "6. Testing", "Storybook").
  > note: `LayerPanel` forwards its ref and shares `getLayerIllustrationPreload`; preload is a `<link>`; jump
  > only inside the list. See `T13-layer-explorer/change-log.md`.

### Phase 3: closing sections (plan step 5)

- [x] **T14. `BuilderChecklist`.** Folder: `T14-builder-checklist`.
  Sources: plan section "3.2 New components", `BuilderChecklist`.
  Outcome: `BuilderChecklist/BuilderChecklist.tsx`. Props: `heading`, `intro`, `rows:
  ReadonlyArray<ChecklistRow>` (structurally the same as `BuilderChecklistRow` from T03), `columnLabels`,
  `onCopy?: (result: 'clipboard' | 'fallback') => void`. A three-column table with `th scope="row"` for
  the question; label/value pairs at 640px and below. "Copy the Checklist" writes plain text with the
  Clipboard API; when that is missing or rejects, a fallback selects a hidden textarea and uses
  `document.execCommand('copy')`. The label reads "Copied to clipboard" for 3s, announced politely. The
  rejection reason is caught as `unknown` and never read beyond logging its type.
  Tests first: table semantics; copied text format; success path; fallback path when
  `navigator.clipboard` is undefined and when `writeText` rejects; label returns after 3s; `onCopy`
  payload.
  Done when: tests pass; a story uses generic rows (the component is not named after this page).
  > note: optional `kicker`, `labels`, `id`, `className`; copy helpers in `builder-checklist.utils.ts`; no `onCopy`
  > when both paths fail. See `T14-builder-checklist/change-log.md`.

- [x] **T15. `SizeQuotePicker`.** Folder: `T15-size-quote-picker`.
  Sources: plan section "3.2 New components", `SizeQuotePicker`; this file, "Decisions already made"
  item 7; `design/README.md`, "Page copy outside `content.js`", Quote.
  Outcome: `SizeQuotePicker/SizeQuotePicker.tsx`. Props: `kicker`, `heading`, `copy`, `phone: {
  display: string; href: string }`, `groupLabel`, `sizes: ReadonlyArray<QuoteSizeOption>`,
  `defaultSizeId`, `formatPrice: (cents: number) => string`, `ctaLabel`, `onSizePick?: (sizeId:
  string) => void`, `onQuoteRequest: (sizeId: string) => void`. A `role="group"` of buttons with
  `aria-pressed`, a live summary ("The Studio, 25m², from €43,450."), and a "Get a Free Quote"
  `<button type="button">` (not a link) that calls `onQuoteRequest` with the picked size. The component
  knows nothing about the enquiry form; the page opens it (T17).
  Tests first: exactly one button pressed; picking updates the summary and calls `onSizePick`; the
  quote button calls `onQuoteRequest` once with the picked id; unknown `defaultSizeId` falls back to
  the first size; the phone link has a `tel:` href.
  Done when: tests pass. The price shown comes from props only; no price literal in the component.
  > note: optional `formatSizeMeta`, `formatSummary`, `labels`, `id`, `className`; the component appends the phone
  > link and a full stop to `copy`. See `T15-size-quote-picker/change-log.md`.

### Phase 4: page, routing and links (plan step 6)

- [x] **T16. Hero choice and hero image.** Folder: `T16-hero-choice`.
  Needs: hero photograph.
  Sources: plan section "3.1 Reused", Hero row; plan section "2. Assets", hero bullet;
  `specs/014-info-page/design/README.md`, sections "Page copy outside `content.js`" (Hero) and "Asset
  notes for T06 and T16"; `fixing_old_bugs/codebase-questions.md`, "Q14. Which components could an info
  page reuse?".
  Outcome: (a) a recorded decision between `HeroBoldBottomText` (has `titleLine2` in the accent colour,
  no kicker) and `HeroWithSideText` (has `subtitle` and a `ReactNode` `title`) for kicker "How we
  build", title "What’s inside every Modular House," with accent "layer by layer", the lead sentence,
  CTA "See What’s Inside" to `#explore`, overlay, 620px. If neither fits, add one optional prop with a
  default that leaves current output unchanged. (b) `specs/014-info-page/design/hero/
  info_page_hero.jpeg` (2972x1280) cropped to 2:1 from the left edge (2560x1280, keeping the frame and
  workers on the right half) and exported as AVIF, WebP and JPEG fallback under 300KB each to
  `apps/web/public/resource/how-we-build/hero/`, with a smaller width for phones. The source is below
  the spec's 2880x1440, so record under "Open for the owner" that the desktop image is about 1.8x, not
  2x.
  Tests first: if a prop is added, a DOM assertion that an existing caller renders the same markup
  without it, and a test of the new prop. For the image, a data test that each hero file exists, is
  under 300KB and is 2:1.
  Done when: the change log names the chosen component and why; existing hero tests pass; the image
  tests pass.
  > note: `HeroWithSideText` with one optional `showExploreLink` prop; `export:hero` script; low encoder qualities;
  > alt text not rendered. See `T16-hero-choice/change-log.md`.

- [x] **T17. `HowWeBuild` route and registration.** Folder: `T17-how-we-build-route`.
  Sources: plan section "4. Page and Routing" (first two bullets); `fixing_old_bugs/
  codebase-questions.md`, "Q13. What does adding a public page involve?"; pattern:
  `apps/web/src/test/routes/cookie-policy.test.tsx`; section copy (checklist and quote headings,
  kickers, intros, labels) from `specs/014-info-page/design/README.md`, section "Page copy outside
  `content.js`", added to the T04 data file.
  Outcome: `apps/web/src/routes/HowWeBuild.tsx` composes Header (transparent over the hero), hero,
  `StatsBar` (dark tone; if `StatsBarBackground` has no dark value, add `'dark'` as a new union member
  with its own CSS, leaving existing values unchanged), explorer intro, `LayerExplorer` with
  `id="explore"`, `BuilderChecklist`, `SizeQuotePicker`, footer, in plan order ("Summary", page order).
  Data comes only from T03 to T05. `'/how-we-build': HowWeBuild` is added to `componentMap`. No SEO tags
  in the component.
  The page also renders `EnquiryFormModal` ("Decisions already made" item 7). `onQuoteRequest` stores
  the picked size and opens the modal with `initialValues={{ roomSize: formatRoomSizeLabel(size) }}`
  (T05, T05B). `handleEnquirySubmit` follows `GardenRoom.tsx`: `preferredProduct: 'Garden Room'`,
  `message: "Preferred room size: <roomSize>"`, `sourcePage: 'how-we-build'` (accepted after T05A).
  Tests first: `apps/web/src/test/routes/how-we-build.test.tsx`: renders at `/how-we-build` with one
  `h1`; sections appear in plan order; the explorer has three tabs; picking The Compact and pressing
  "Get a Free Quote" opens the dialog with "The Compact (15m²)" in "Preferred Room Size"; submitting
  calls a mocked `apiClient.submitEnquiry` once with `sourcePage: 'how-we-build'` and that size in
  `message`; no link to `/contact?product=` is rendered. T01's guard still passes (it checks metadata
  against the map, so mapping the route before T18 adds metadata is safe).
  Done when: tests pass.
  > note: test renders through `componentMap` until T18; intro and explorer share `section#explore`; `tel:` href
  > derived from the display number. See `T17-how-we-build-route/change-log.md`.

- [x] **T18. Metadata and structured data.** Folder: `T18-how-we-build-metadata`.
  Sources: plan section "4. Page and Routing" (third and fourth bullets); patterns:
  `apps/web/src/data/house-extension-faqs.ts` and `apps/web/src/test/routes/house-extension-faqs.test.tsx`.
  Outcome: a `routesMetadata` entry with title, description, canonical, Open Graph image, Twitter card,
  sitemap priority 0.7, and `WebPage`, `BreadcrumbList` and `FAQPage` schema. The `FAQPage` items are
  generated from `BUILDER_CHECKLIST` (question and our answer).
  Tests first: schema question and answer text equals the checklist exactly; the route is in the sitemap
  set; T01's guard passes with the new path.
  Done when: tests pass and `pnpm --filter @modular-house/web typecheck` passes (node config included).
  > note: search title and description written from the page copy; 1200x630 sharing JPEG from `export:hero`; no
  > `Product` schema. See `T18-how-we-build-metadata/change-log.md`.

- [x] **T19. Navigation and contextual links.** Folder: `T19-how-we-build-links`.
  Sources: plan section "3.1 Reused", Header and Footer rows; plan section "4. Page and Routing", last
  bullet; pattern: `apps/web/src/test/components/footer-cookie-link.test.tsx`.
  Outcome: "How We Build" in the header nav list (`apps/web/src/components/Header.tsx`), "How we build"
  in the footer (`apps/web/src/components/Footer.tsx`), and a "See what's inside the walls" link on
  `GardenRoom.tsx` and `HouseExtension.tsx`, placed through existing props or data, not by editing the
  shared components' markup.
  Tests first: each link exists with the correct `href` and accessible name.
  Done when: tests pass.
  > note: link labels in `how-we-build-links.ts`; garden room link in `FeatureSection` `introText`, house extension
  > link as page markup below Quality & Trust. See `T19-how-we-build-links/change-log.md`.

- [x] **T20. Build verification in CI.** Folder: `T20-build-verification`.
  Sources: plan section "4. Page and Routing" ("Prerender and sitemap ..."); `fixing_old_bugs/
  agent-implementation-prompt.md`, task D4; `fixing_old_bugs/codebase-questions.md`, "Q13" ("CI does
  not run `verify:build` or `verify:sitemap`").
  Outcome: `/how-we-build` added to the routes checked by `apps/web/scripts/verify-build.ts` (title,
  canonical, `h1`, JSON-LD present), and `.github/workflows/ci.yml` runs `verify:build` and
  `verify:sitemap` after the web build.
  Tests first: add the route to `verify-build.ts` with a deliberately wrong expected title, run
  `pnpm build` and `verify:build`, and confirm it fails naming `/how-we-build`; then set the real title.
  Done when: `pnpm build`, `verify:build` and `verify:sitemap` pass locally, and the CI change is
  committed (`ci(web): ...`). Do not push.
  > note: checks are data in `PAGE_EXPECTATIONS`; the CI steps have not run on GitHub (not pushed). See
  > `T20-build-verification/change-log.md`.

### Phase 5: analytics (plan step 7)

- [x] **T21. Typed analytics adapter.** Folder: `T21-analytics-adapter`.
  Sources: plan section "5. Analytics"; `apps/web/src/analytics/consent.ts` (`hasAnalyticsConsent`);
  `apps/web/src/types/google-analytics.d.ts`.
  Outcome: `apps/web/src/analytics/events.ts` exports `AnalyticsEventMap` (event name to payload
  interface: `tab_view { tab }`, `layer_view { tab; layer }`, `reached_end { tab }`, `size_pick { size }`,
  `quote_click { size }`, `checklist_copy` with an empty payload) and
  `trackEvent<K extends keyof AnalyticsEventMap>(name: K, params: AnalyticsEventMap[K]): void`. It calls
  `window.gtag('event', name, params)` only with consent, and does nothing when `window` or `gtag` is
  undefined.
  Tests first: `events.test.ts`: no call without consent; no throw without `window.gtag`; correct call
  with consent; a type-level test (`expectTypeOf`) that a wrong payload does not compile.
  Done when: tests pass.
  > note: wrong-payload checks use `expectTypeOf().not.toExtend` (no `@ts-expect-error`) and run under
  > `pnpm typecheck`; `checklist_copy` payload is `Record<string, never>`. See `T21-analytics-adapter/change-log.md`.

- [x] **T22. Wire analytics on the page.** Folder: `T22-analytics-wiring`.
  Sources: plan section "5. Analytics" (table); plan section "Design Principles", item 1 (analytics as
  injected callbacks).
  Outcome: `HowWeBuild.tsx` passes thin callbacks from T21 to `LayerExplorer`, `BuilderChecklist` and
  `SizeQuotePicker`. No UI package file mentions `gtag`, `dataLayer` or `trackEvent`.
  Tests first: extend `how-we-build.test.tsx` with a mocked `trackEvent`: tab click sends `tab_view`;
  size pick and quote click send their events; copy sends `checklist_copy`. A grep test asserts that
  `packages/ui/src` contains no `gtag` or `dataLayer`.
  Done when: tests pass.
  > note: the scan exempts the pre-existing `PromoBanner.tsx` and `PromoBanner.test.tsx` (`dataLayer`,
  > feature 011); `layer_view` and `reached_end` are wired but not tested at page level. See
  > `T22-analytics-wiring/change-log.md`.

### Phase 6: responsive, accessibility and release checks (plan step 8)

- [x] **T23. Responsive and accessibility pass.** Folder: `T23-responsive-a11y`.
  Sources: plan section "3.4 Responsive layout" (table and typography paragraph); plan section "6.
  Testing", "Manual" bullet.
  Outcome: layout matches the table at 1440, 834 and 390 widths; body 18/30 (17/27 phone), labels 16px,
  layer names 26px (22px phone); reading text uses the `title` colour token, never `ink-muted`; touch
  targets at least 44px; 2px accent focus ring; links underlined.
  Tests first: browser-mode tests in `packages/ui` reading computed styles at each viewport for the
  values above; Storybook a11y addon run on every new story with no violations.
  Done when: tests pass, and the change log lists any canvas mismatch found in Storybook review for the
  owner.
  > note: tests load the site stylesheet (its global `p` rule greyed reading text on the live page); quote copy
  > moved off `on-panel-muted`. Follow-up (owner decision): the explorer scrolls the page's scroll container,
  > not only `window`, and the page passes a sticky offset of 0. See `T23-responsive-a11y/change-log.md`.

- [x] **T24. Release checks and launch list.** Folder: `T24-release-checks`.
  Sources: plan section "7. Task Order", step 8; plan section "8. Open Before Launch".
  Outcome: all checks below run and are recorded; `specs/014-info-page/T24-release-checks/
  launch-checklist.md` lists every item of plan section 8 with its status, plus the manual checks of
  plan section "6. Testing" (VoiceOver and NVDA, Lighthouse accessibility 100, CLS < 0.05, usability with
  customers aged 45+) for the owner.
  Done when: every check passes or its failure is recorded as it is; `graphify update .` has run.
  > note: Lighthouse run with `lhci collect` only (the repo config uploads publicly and its `/index.html` URLs
  > measure a 404 swap); 4 findings recorded, none fixed. See `T24-release-checks/launch-checklist.md`.

## Rules

- Do only what the worklist says. Not included: the three "Archive" canvas pages (plan header), a fourth
  part, interactive drawings, and anything from `fixing_old_bugs/improvement-plan.md` outside sections 2
  and 4.
- Do not change prices, warranty terms or legal wording. Copy comes from `specs/014-info-page/design/`
  only; it is marked draft (plan section 8, first bullet), so record every figure used in the change
  log.
- `specs/014-info-page/design/` is reference material. App and package code never imports from it;
  tests may read it with `fs` to compare text. Assets are copied out of it into `apps/web/public/`.
- Do not add dependencies or database migrations without asking.
- Never deploy, run `docker-compose.prod.yml`, or send real emails.
- Reused components are changed only by adding an optional prop or union member with a default that
  leaves existing pages unchanged, and only with a regression test.

## Stop and ask when

- A required owner input is blank.
- A test still fails after three honest attempts. Report what you tried and the error.
- The fix needs work outside the worklist, or the code contradicts a "Decisions already made" item.

## Checks before finishing a phase

```
pnpm --filter @modular-house/ui test
pnpm --filter @modular-house/web test:run
pnpm lint
pnpm typecheck
```

In Phase 1 (T05A changes `apps/api`), also run the API suite. It needs the local database on port
5434; if that is unreachable, start Docker Desktop and wait for the `modular-house-postgres` container
to be healthy. CI also needs `db:seed`, which the local database may already have.

```
pnpm --filter @modular-house/api test:run -- --no-file-parallelism
```

From Phase 4 onwards, also run:

```
pnpm build
pnpm --filter @modular-house/web verify:build
pnpm --filter @modular-house/web verify:sitemap
```

Run `graphify update .` after code changes. Report any failure as it is, including ones that were there
before you started.

## Handoff

Finish with:
- **Completed:** task IDs, commits and task folders
- **Reviews:** verdict per task from each `review-log.md`, or "awaiting review"
- **Checks:** commands run and their results
- **Deviations:** what changed from the task text, and why
- **Needs the owner:** open questions or manual checks
- **Next:** the first unticked task
