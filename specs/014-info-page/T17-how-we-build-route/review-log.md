# Review log: T17 `HowWeBuild` route and registration

## 2026-12-18 - T17 (baseline: 6e89e00, reviewed: ff0090b)

T17 - PASS - the blocking cast finding and the three nits of the previous review are fixed; tests, lint and typecheck
pass.

**Done when, line by line:**
- [x] Tests pass - re-run below; the fix changes no behaviour, only types, one data constant and comments.
- [x] Finding 1 (blocking) - `apps/web/src/test/routes/how-we-build.test.tsx:90-96`: `getSection` now returns
  `HTMLElement`, narrowing with `instanceof HTMLElement` and throwing otherwise; the three `as HTMLElement` casts
  (`:165`, `:175`, `:188`) are removed. `grep -n " as " how-we-build.test.tsx` finds nothing.
- [x] Finding 2 (nit) - `HOW_WE_BUILD_STATS_LABEL = 'Key figures'` added to `apps/web/src/data/how-we-build-data.ts`
  beside `HOW_WE_BUILD_STATS`, with a JSDoc line; `HowWeBuild.tsx:203` passes it as `ariaLabel`.
- [x] Finding 3 (nit) - `HowWeBuild.tsx:176-177` now cites `specs/014-info-page/T16-hero-choice/change-log.md`,
  section "Decision: `HeroWithSideText`".
- [x] Finding 4 (nit) - `packages/ui/src/components/StatsBar/StatsBar.css:33-38` states that the `--brand-*` names are
  optional overrides no stylesheet defines and that the fallbacks are the dark-theme values of
  `specs/014-info-page/design/canvas/tokens.css`. Checked: the dark block of `tokens.css` sets `--night: #0a0d0e`
  (`:57`), `--accent-text: #c26536` (`:54`) and `--on-panel-muted: #b8bcc4` (`:59`), matching the fallbacks.
- [x] New change-log entry on top of `T17-how-we-build-route/change-log.md`, naming the review findings it answers.

**Re-run by the reviewer:**
- `npx vitest run --project unit src/components/StatsBar` (in `packages/ui`) -> `Tests 5 passed (5)`
- `npx vitest run src/test/routes/how-we-build.test.tsx src/test/routes/route-coverage.test.tsx src/data/__tests__`
  (in `apps/web`) -> `Test Files 11 passed (11)`, `Tests 87 passed (87)`
- `pnpm --filter @modular-house/ui lint` / `typecheck` -> exit 0 / exit 0
- `pnpm --filter @modular-house/web lint` / `typecheck` -> exit 0 / exit 0
- `git status --short` before writing this entry: clean.

**Typing audit:** `git diff 6e89e00 ff0090b | grep -nE "\bany\b|as unknown as|@ts-(ignore|expect-error)"` and a
search for added ` as <Type>` casts -> no hits. `any` found: none. `unknown` uses: none.

**Diff audit:** `git diff --name-only 6e89e00 ff0090b` lists 5 files (`how-we-build-data.ts`, `HowWeBuild.tsx`,
`how-we-build.test.tsx`, `StatsBar.css`, the change log); each is named in the new change-log entry: yes. Dependency
or lockfile changes: none.

**Findings:**
1. Commit `ff0090b` - note, no change asked. The commit is typed `test(web)` but also touches `apps/web` source and
   `packages/ui` CSS (comment only). The commit rule forbids rewriting existing commits, so it stays as is.

## 2026-12-18 - T17 (baseline: 73c37b5, reviewed: 30318c4)

T17 - FAIL - the page, the registration, the dark stat strip and the quote enquiry are correct and every test fails
when its change is reverted, but the new route test silences the type checker with three `as HTMLElement` casts,
which "Typing rules" forbids; three nits.

**Done when, line by line:**
- [x] Tests pass - `how-we-build.test.tsx` 11 tests, `route-coverage.test.tsx` 4 tests, `StatsBar.test.tsx` 5 tests
  (re-run below).
- [x] Each "Tests first" item has a test: one `h1` at `/how-we-build` (`how-we-build.test.tsx`, "is registered in the
  route component map and renders one h1"); plan order ("composes hero, stat strip, explorer intro, explorer,
  checklist and quote in plan order"); three tabs ("offers the three explorer tabs in data order"); The Compact opens
  the dialog with "The Compact (15m²)" ("opens the quick enquiry form ..."); one `submitEnquiry` call with
  `sourcePage: 'how-we-build'` and the size in `message` ("submits the enquiry once ..."); no `/contact?product=`
  link ("renders no link to /contact?product="). T01's guard (`route-coverage.test.tsx`) passes.

**Outcome, element by element:**
- [x] Plan order - `HowWeBuild.tsx:181-275`: hero, `StatsBar`, `section#explore` (intro then `LayerExplorer`),
  `BuilderChecklist#checklist`, `SizeQuotePicker#quote`, then `EnquiryFormModal`. Header and footer come from
  `TemplateLayout`; the page sets the overlay header the way `GardenRoom.tsx:108-115` and `HouseExtension.tsx:79-86`
  do.
- [x] Data only from T03 to T05 and T16 - every copy string, stat, part, row, size and image comes from
  `how-we-build-data.ts`, `how-we-build-checklist.ts` and `how-we-build-sizes.ts`; prices go through
  `formatPriceCents`. Exception: the `ariaLabel="Key figures"` literal (finding 2).
- [x] No SEO tags - no `Helmet`, `<title>`, `<meta>` or JSON-LD in `HowWeBuild.tsx`.
- [x] No price literal - `grep -nE "[0-9]{3,}|€" HowWeBuild.tsx` hits only the "T16" and section numbers in comments;
  the T05 guard (`how-we-build-sizes.test.ts`, "contain no price literal") passes.
- [x] `'/how-we-build': HowWeBuild` in `componentMap` - `route-config.tsx:36-37`.
- [x] StatsBar change is additive with a regression test - `StatsBar.tsx:56` adds `'dark'` to the union; the default
  (`'secondary'`) is unchanged; `StatsBar.css` adds three `:root` aliases and one `.stats-bar--bg-dark` rule, the
  `primary`/`secondary` rules are untouched; the story adds `DarkBackground` and `dark` to the control.
  `StatsBar.test.tsx` pins the default markup and the light label colour. No other reused component is changed
  (`HeroWithSideText` is restyled only through the page-scoped `.how-we-build__hero.hero-container` class).
- [x] Item 7 of "Decisions already made" - `handleQuoteRequest` stores `formatRoomSizeLabel(size)` and opens the
  modal (`HowWeBuild.tsx:137-144`); `initialValues={{ roomSize: enquiryRoomSize }}` (`:273`);
  `handleEnquirySubmit` maps the payload as `GardenRoom.tsx` does, with `preferredProduct: 'Garden Room'`,
  `message: "Preferred room size: ..."` and `sourcePage: 'how-we-build'` (`:152-162`).
- [x] `id="explore"` - the intro and `LayerExplorer` share `<section id="explore" aria-labelledby=...>`
  (`HowWeBuild.tsx:210-224`), so the hero CTA lands on the intro as in the canvas and `LayerExplorer` needs no new
  prop. Accepted as recorded under "Deviations".
- [x] Copy matches `specs/014-info-page/design/README.md`, section "Page copy outside `content.js`", word for word
  (curly apostrophes included): Checklist kicker, heading, intro, "Copy the Checklist" / "Copied to clipboard", the
  three column labels; Quote kicker, heading, group label "Garden room size", summary label "Your quote request",
  button "Get a Free Quote". The quote text is split into `copy` ("... Call us on"), the phone link
  "+353 83 028 0000" and the full stop that `SizeQuotePicker.tsx:240-241` appends, giving the README sentence. Hero,
  Stats and Explorer intro were checked in T04 and are unchanged.
- [x] Document references in new files name document, directory and section, except finding 3.

**Re-run by the reviewer:**
- `npx vitest run --project unit src/components/StatsBar` (in `packages/ui`) -> `Tests 5 passed (5)`
- `npx vitest run src/test/routes/how-we-build.test.tsx src/test/routes/route-coverage.test.tsx src/data/__tests__`
  (in `apps/web`) -> `Test Files 11 passed (11)`, `Tests 87 passed (87)`
- `pnpm --filter @modular-house/ui lint` / `typecheck` -> exit 0 / exit 0
- `pnpm --filter @modular-house/web lint` / `typecheck` -> exit 0 / exit 0
- Mutation checks (each applied alone, run, restored with `git checkout --`; the `__screenshots__/` folder the browser
  runner created under `StatsBar` was deleted):
  - `'/how-we-build': HowWeBuild` removed from `componentMap` -> `Tests 11 failed | 4 passed (15)` (every page test;
    the route guard still passes, as the task expects)
  - `ENQUIRY_SOURCE_PAGE = 'garden-room'` -> 1 failed ("submits the enquiry once with the how-we-build source ...")
  - `initialValues` dropped -> 2 failed ("opens the quick enquiry form ...", "submits the enquiry once ...")
  - `backgroundColor="dark"` removed (default) -> 1 failed ("uses the dark stat strip with the four stats")
  - `.stats-bar--bg-dark` rule removed -> 1 failed ("paints the dark variant ...": `expected 'rgba(0, 0, 0, 0)' to
    be 'rgb(10, 13, 14)'`)
- `git status --short` after restoring: clean apart from this review log.

**Typing audit:** `any` found: none (the six grep hits are the English word "any" in copy and comments, e.g.
"Questions to ask any builder"). `unknown` uses: none. `as` casts: three, all in
`apps/web/src/test/routes/how-we-build.test.tsx` (`:165`, `:175`, `:188`), each downcasting the `Element` returned by
`getSection` to `HTMLElement`. They are not test doubles, so "Typing rules" rejects them (finding 1). No
`@ts-ignore`, `@ts-expect-error` or non-null `!`. New data constants are typed (`HOW_WE_BUILD_CHECKLIST_COPY:
HowWeBuildChecklistCopy`, `HOW_WE_BUILD_QUOTE_COPY: HowWeBuildQuoteCopy`); `apps/web/src/types/how-we-build.ts` still
does not import `@modular-house/ui`.

**Diff audit:** `git diff --name-only 73c37b5 30318c4` lists 12 files; each is named in the change log: yes.
Dependency or lockfile changes: none.

**Findings:**
1. `apps/web/src/test/routes/how-we-build.test.tsx:90`, `:165`, `:175`, `:188` - blocking. `getSection` returns
   `Element` and three call sites cast it with `as HTMLElement`, which "Typing rules" forbids ("Do not silence the
   type checker with `as` casts ... except a test double"). Fix: make `getSection` return `HTMLElement`, narrowing with
   `instanceof HTMLElement` and throwing otherwise (as `getRoomSizeInput` and `StatsBar.test.tsx`'s `getRoot`
   already do), and drop the three casts.
2. `apps/web/src/routes/HowWeBuild.tsx:201` - nit. `ariaLabel="Key figures"` is copy written in the component, while
   the Outcome says data comes only from T03 to T05. Fix: move the label into the T04 data file (for example a
   `HOW_WE_BUILD_STATS_LABEL` constant beside `HOW_WE_BUILD_STATS`) and pass it from there.
3. `apps/web/src/routes/HowWeBuild.tsx:174-175` - nit. `specs/014-info-page/T16-hero-choice/change-log.md` is cited
   without a section. Fix: add section "Decision: `HeroWithSideText`".
4. `packages/ui/src/components/StatsBar/StatsBar.css:34-36` - nit. `--brand-night`, `--brand-accent-text-dark` and
   `--brand-on-panel-muted` are not defined anywhere in `apps/web/src/styles` or `packages/ui/src`, so the fallbacks
   are what every page renders; the comment reads as if these were existing tokens. Fix: state in the comment that
   the brand tokens are optional overrides and the fallbacks are the canvas values in use.
5. `packages/ui/src/components/StatsBar/StatsBar.test.tsx:58-66` - note, no change asked. As in T16, the regression
   test compares "prop omitted" with "`'secondary'`" in the new code, so it pins the default rather than the
   pre-task markup; the diff shows the class assembly unchanged, so the claim holds.
