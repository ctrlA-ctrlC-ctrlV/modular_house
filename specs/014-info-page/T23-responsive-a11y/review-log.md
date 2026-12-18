# Review log: T23 Responsive and accessibility pass

## 2026-12-18 - T23 follow-up (baseline: f17baa4, reviewed: 8443e81)

T23 follow-up - PASS-WITH-NITS - the explorer now jumps the page's scroll container and the page sticks the panel at 0, per the owner decision; both new behaviours are tested and fail on revert; nits on one untested listener and one header line

**Done when, line by line:**
- [x] Tab changes and layer deep links move the element that scrolls the page - `LayerExplorer.tsx` L220 and L241
  call `scrollContainerBy(findScrollContainer(...), delta)`. Re-run: `npx vitest run --project unit
  src/components/LayerExplorer` (in `packages/ui`) -> `Tests 70 passed (70)`. With `LayerExplorer.tsx` and
  `useCurrentLayer.ts` restored from f17baa4: `Tests 2 failed | 68 passed (70)`, failing
  `moves the container, not the window, ...` (`expected -400 to be 80`) and `scrolls a layer deep link into the
  reading position inside the container` (`expected 0 to be greater than 0`), the same lines as the change log's
  Red. The third new case (`follows a jump of the container to the end of the list`) passes on revert, as the
  change log states.
- [x] Pages that scroll the window behave as before - `scrollContainerBy(null, d)` calls
  `window.scrollTo({ top: window.scrollY + d, behavior: 'instant' })`, the same call as before; the existing
  window-scrolling cases in `LayerExplorer.test.tsx` and `useCurrentLayer.test.tsx` pass unchanged, and
  `scroll-container.test.ts` asserts the window call and the `null` results (normal flow, no element, content that
  fits, `overflow: hidden`). The deep link now rounds only the delta (`scrollY + ceil(d)` instead of
  `ceil(scrollY + d)`), a sub-pixel difference with no visible effect.
- [x] How We Build passes a sticky offset of 0 (owner decision of 2026-12-18, departing from the 64/56 of plan
  section "3.2 New components") - `apps/web/src/routes/HowWeBuild.tsx` L99, `{ desktop: 0, phone: 0 }`, with a
  comment that names the decision, the plan section and the change log. Re-run: `npx vitest run
  src/test/routes/how-we-build.test.tsx` (in `apps/web`) -> `Tests 20 passed (20)`; with the constant restored from
  f17baa4: `1 failed | 19 passed`, `expected '64px' to be '0px'`. Recorded under "Deviations" in the change log and
  in the T23 note of `implementation-script.md`. The `stickyTopOffset` prop and its defaults are unchanged
  (Open-Closed: the page passes a value, the component is not edited for it).
- [x] SSR safety - `findScrollContainer` touches `document` and `getComputedStyle` only inside `useEffect` bodies
  (`LayerExplorer.tsx` deep-link effect, `useCurrentLayer.ts` effect) and the tab-select callback; nothing runs
  during render.
- [x] Listener cleanup - `useCurrentLayer.ts` L266-273: the container listener is added with the same
  `scheduleMeasure` reference and removed in the effect cleanup next to the window listeners; the container is
  held in the effect closure, so the element that was subscribed is the one unsubscribed.

**Re-run by the reviewer:** `npx vitest run --project unit src/components/LayerExplorer` -> `6 files, 70 passed`;
`npx vitest run --project unit src/test/how-we-build-responsive.test.tsx` -> `56 passed (56)`;
`npx vitest run src/test/routes/how-we-build.test.tsx` (apps/web) -> `20 passed (20)`; `pnpm lint` -> exit 0;
`pnpm typecheck` -> exit 0. The `__screenshots__` folder written by the revert run was deleted and every file
restored.

**Typing audit:** `any` found: none (two hits, both prose: "any scrolling" in a `useCurrentLayer.ts` comment and
"any canvas mismatch" in `implementation-script.md`). No `as` casts, `@ts-` directives or non-null `!` added.
`unknown` uses: none.

**Diff audit:** `git diff --name-only f17baa4 8443e81` lists 10 files; the 8 code and test files are named in the
change log's Green list; `change-log.md` and the T23 note in `implementation-script.md` are the task's own records.
Dependency or lockfile changes: none.

**Findings:**
1. `packages/ui/src/components/LayerExplorer/useCurrentLayer.ts` L266, nit: the container scroll listener has no
   test that fails without it (the new end-of-list case passes on revert because the IntersectionObserver already
   reports that jump), and the container is resolved once per `key` with the "content overflows" condition, so a
   page whose container does not yet overflow when the effect runs (content still loading) gets no listener until
   the ids change. The IntersectionObserver still covers heading crossings, so only the last-card check is
   affected. Fix asked: either resolve the listener target without the overflow condition (any `auto`/`scroll`
   ancestor), or record the limitation in the hook header's "LIMITATIONS".
2. `packages/ui/src/components/LayerExplorer/scroll-container.ts` L14-15, nit: the "RESOLUTION RULE" header names
   `overflow-y` `auto` or `scroll`, but `SCROLLING_OVERFLOW` (L29) also accepts `overlay`; name all three in the
   header. Related note for the header: an ancestor with only `overflow-x: hidden` computes `overflow-y: auto`, so
   it qualifies if it is height-constrained and overflowing; the nearest such box wins over the page scroller,
   which is the intended behaviour for nested scrollers but worth one line.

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
