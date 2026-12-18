# Review log: T23 Responsive and accessibility pass

## 2026-12-18 - T23 (baseline: 4ce1701, reviewed: 64a6966)

T23 - PASS-WITH-NITS - computed-style tests and the story a11y gate pass and fail on revert; deviations are recorded; the two scroll issues were rightly left for the owner

**Done when, line by line:**
- [x] Tests pass - `npx vitest run --project unit src/test/how-we-build-responsive.test.tsx` (in `packages/ui`)
  -> `Tests 56 passed (56)` at 1440x900, 834x1112 and 390x844. The cases cover tab height (52/48), drawing box
  (400/250), panel grid spans (8+4 of 12, 5+3 of 8, stacked on phone), the phone panel at about 370px, name column
  300px, label columns 220/190 (stacked on phone), 32px row spacing, the part summary as the first list item on
  phone, body 18/30 (17/27 phone), labels 16px, layer names 26/22, title colour and weight >= 400 on 20 reading-text
  selectors, 44px controls, 2px focus rings and underlined links. The site stylesheet
  (`apps/web/src/styles/style.css`) is loaded, so the global `p` rule is part of what is tested.
- [x] Storybook a11y addon run on every new story with no violations - `a11y: { test: 'error' }` is set in the meta
  of all six new components' stories; `npx vitest run --project storybook src/components/LayerExplorer
  src/components/LayerTabs src/components/LayerPanel src/components/LayerCard src/components/BuilderChecklist
  src/components/SizeQuotePicker` -> `Test Files 6 passed (6)`, `Tests 28 passed (28)`.
- [x] The change log lists any canvas mismatch for the owner - `specs/014-info-page/T23-responsive-a11y/change-log.md`,
  section "Canvas mismatches for the owner", items 1 to 4 (muted quote copy, checklist 18/28, light grey reading
  paragraphs, panel lead and eyebrow sizes kept). The canvas could not be rendered outside the design tool, so the
  comparison is against the canvas source values and the built page; this is recorded under "Deviations" and is
  accepted.

**Re-run by the reviewer:**
- `npx vitest run --project unit src/test/how-we-build-responsive.test.tsx` -> `Tests 56 passed (56)`
- `npx vitest run --project storybook` (six components above) -> `Tests 28 passed (28)`
- `pnpm --filter @modular-house/ui lint` -> exit 0
- `pnpm typecheck` -> exit 0 (api, ui, web)
- Revert checks (each file restored from 4ce1701 with `git show`, run, then `git checkout --`):
  - `SizeQuotePicker.css` -> `56 tests | 6 failed`
  - `BuilderChecklist.css` -> `56 tests | 8 failed`
  - `LayerPanel.css` -> `56 tests | 6 failed`
  - `LayerCard.css` -> `56 tests | 3 failed`
  - `LayerExplorer.css` -> `56 tests | 6 failed`
  - `LayerTabs.stories.tsx` meta `render` and `LayerPanel.stories.tsx` story tab panel removed, gate kept ->
    `4 failed`: LayerTabs `Wall Selected`, `Phone`; LayerPanel `Phone`, `With Tabs`; all
    `aria-valid-attr-value`, as in the change log's Red section.
  - `apps/web/src/routes/HowWeBuild.css` is not covered by any test (see finding 2).
- The `__screenshots__` folder Vitest wrote under `packages/ui/src/test/` was deleted; every file was restored and
  `git status` was clean before this log was written.

**Typing audit:** `any` found: none (the only grep hit is the English word "any" in a context line of
`implementation-script.md`). `unknown` uses: none. No `as` casts, `@ts-ignore`, `@ts-expect-error` or non-null `!`
in the added code; the `as` hits are namespace imports of the story modules for `composeStories`.

**Diff audit:** `git diff --name-only 4ce1701 64a6966` lists 15 files; each is named in the change log: yes, apart
from `specs/014-info-page/implementation-script.md` (the ticked T23 box and its `> note:`), which section "For each
task", steps 6 and 7, require in the task commit. Dependency or lockfile changes: none.

**Deviations and owner items, judged:**
- Test target is the stories and the built page, not rendered canvas artboards: accepted; the canvas needs the
  design tool's runtime, and the canvas values were compared from source.
- Dark `title` asserted as the site's `--brand-white` (#fefefe), not #ffffff: accepted; it is the value the page
  renders.
- Ochre, not accent, focus ring on the dark quote section: built that way in T15 and kept; recorded for the owner.
  Accepted as an owner decision.
- Panel lead 17/27, "Now reading" 17/25, kickers 14px and checklist column headings 15px kept at canvas sizes:
  accepted; these are summary text and uppercase eyebrows, and the item is listed for the owner rather than
  silently resolved.
- Inline `tel:` link not enlarged to 44px: accepted; WCAG 2.5.8 exempts inline links, and every button and tab
  measures at least 48px.
- Open item "explorer scrolls `window`, not `div.theme-template`": rightly left for the owner. T23's outcome is
  layout, type, colour, touch targets, focus rings and links; changing the explorer's scroll target is behaviour of
  T13 and T17 and falls under section "Stop and ask when" ("the fix needs work outside the worklist"). It is
  nevertheless a live defect against `specs/014-info-page/plan.md`, section "3.2 New components in
  `packages/ui/src/components/`" (`LayerExplorer`, "Tab change: ... jump ... to the top of the panel, layer 1
  current"); see finding 3.
- Open item "gap above the sticky panel": rightly left for the owner. The 64/56 offsets are fixed by
  `specs/014-info-page/plan.md`, section "3.2 New components in `packages/ui/src/components/`" (`stickyTopOffset`
  "64 desktop, 56 phone") and by task T13 in `specs/014-info-page/implementation-script.md`, section "Worklist";
  changing them would contradict the plan, which also requires a stop-and-ask.

**Findings:**
1. `packages/ui/src/test/how-we-build-responsive.test.tsx:17-18` - nit - the file header says reading text on the
   dark quote section is `#ffffff`, but the test asserts `TITLE_ON_DARK = 'rgb(254, 254, 254)'` (#fefefe, the site's
   `--brand-white`). Align the header with the constant's own comment.
2. `apps/web/src/routes/HowWeBuild.css:137-138` - nit - the `font-weight: 400` added to `.how-we-build__intro-text`
   has no test that fails without it (the UI-package test renders stories, not the page route, and no
   `apps/web` test reads this rule), and the change log's Red section lists no failure for it. Add a computed-style
   check in an `apps/web` browser test, or record in the change log that the change was verified only by the
   screenshot review.
3. `packages/ui/src/components/LayerExplorer/LayerExplorer.tsx:215,236` - nit for T23, launch-relevant - both open
   items (the `window.scrollTo` scroll target versus the site's `div.theme-template` scroll container, and the
   gap left by the 64/56 sticky offset under an overlay header) must be carried into the T24 launch checklist
   (`specs/014-info-page/T24-release-checks/launch-checklist.md`) as owner decisions, since the tab-change jump does
   not work on the live page. No change is asked of T23.
