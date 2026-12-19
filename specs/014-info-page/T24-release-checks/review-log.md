# Review log: T24 Release checks and launch list

## 2026-12-19 - T24 (baseline: 8199094, reviewed: aa8c210)

T24 - PASS-WITH-NITS - every plan section 8 bullet and every plan section 6 manual check is listed with a status, the re-run checks and a fresh Lighthouse run match the recorded results, and findings 4.1 to 4.3 hold at the cited lines; nits are two owner items missing from section 3, an inaccurate "not pushed / CI has not run" statement, the "11 routes" count, and short document references.

**Done when, line by line:**
- [x] "every check passes or its failure is recorded as it is" - re-ran the Phase 6 checks (below); all exit 0
  with the counts recorded in `launch-checklist.md`, section 5. Lighthouse re-run once on the directory URL:
  accessibility 100, CLS 0, performance 75, best practices 96, SEO 92; `crawlable-anchors` and `errors-in-console`
  fail exactly as findings 4.1 and 4.2 state (console item: "React does not recognize the `%s` prop on a DOM
  element").
- [x] "`launch-checklist.md` lists every item of plan section 8 with its status" - `specs/014-info-page/plan.md`,
  section "8. Open Before Launch" (L258-L268) has five bullets; they are rows 1.1 (Owner), 1.2 (Owner), 1.3
  (Done), 1.4 (Decided) and 1.5 (Manual). Row 1.4's evidence holds: `implementation-script.md`, "Decisions
  already made", item 7, and the test `renders no link to /contact?product=`
  (`apps/web/src/test/routes/how-we-build.test.tsx:231`).
- [x] "plus the manual checks of plan section 6" - plan section "6. Testing", "Manual" bullet (1440/834/390 against
  the canvas, VoiceOver and NVDA, Lighthouse accessibility 100, CLS < 0.05 while drawings swap) and the task's
  usability check are rows 2.1 to 2.4, each with a status; 2.5 and 2.6 add the T22 and T14 manual checks.
- [x] "`graphify update .` has run" - stated in the change log; T24 changes no code, so the graph has nothing new to
  index from this commit.

**Section 3 spot-check against the "Open for the owner" sections of `specs/014-info-page/T*/change-log.md`:**
- Closures verified: the two T23 scroll items (tab change via `window.scrollTo`, gap above the sticky panel) are
  closed by `8443e81` (`scroll-container.ts`, `LayerExplorer.tsx`, `HowWeBuild.tsx` sticky offset) and `141f754`;
  the T19 three-button House Extensions strip is closed by `85c9672` (link moved out of the closing strip into
  `#quality-trust`); the T15 copy colour on dark is closed by T23 and restated in 3.1.
- Carried correctly: T03/T04/T17/T18 figures (1.1), T05A (3.15), T05B (3.6), T06 (1.2, 3.12), T07 (3.8),
  T08/T12 (3.7), T09 (3.14), T13 hash/router (3.11), T14 (2.2, 2.6, 3.9), T15 (3.3), T16 (3.4), T18 (3.5),
  T19 footer label (3.10), T20 (4.4), T22 (2.5, 3.13), T23 (3.1, 3.2).
- Missing: see findings 1 and 2.

**Findings 4.1 to 4.3, cited facts:**
- 4.1: `packages/ui/src/components/HeroWithSideText/HeroWithSideText.tsx:235` is
  `{subtitle && <a className="hero-subtitle">{subtitle}</a>}`; the line was last touched in `2c5b4cc`
  (2026-01-09, on `main`), the component dates from December 2025; `HeroWithSideText` is used by `Landing.tsx`
  and `HowWeBuild.tsx`. Confirmed.
- 4.2: `packages/ui/src/components/OptimizedImage/OptimizedImage.tsx:286` is
  `fetchPriority={fetchPriority as 'high' | 'low' | 'auto'}`, from `0b437ec` (2026-03-02, on `main`); React is
  `^18.3.1` in `packages/ui` and `apps/web`. Confirmed, and reproduced in the Lighthouse console audit.
- 4.3: `apps/web/lighthouserc.json` collects five `http://localhost/<page>/index.html` URLs, has no
  `/how-we-build` entry, and uploads to `temporary-public-storage`. Confirmed. The 404-swap CLS of 0.139 was not
  re-measured (the reviewer ran only the directory URL).

**Re-run by the reviewer:**
- `pnpm --filter @modular-house/web test:run` -> `Test Files 77 passed (77)`, `Tests 679 passed (679)`
- `pnpm lint` -> exit 0
- `pnpm typecheck` -> exit 0
- `pnpm build` -> exit 0
- `pnpm --filter @modular-house/web verify:build` -> `All verified routes passed checks.`, including
  `[PASS] /how-we-build verified.` (8 routes, plus `404.html` and two favicons)
- `pnpm --filter @modular-house/web verify:sitemap` -> `Verification SUCCESS. All routes are present in the
  sitemap.`, including `[PASS] Route found: /how-we-build`
- `npx lhci collect --staticDistDir=./dist/client --url=http://localhost/how-we-build/ --numberOfRuns=1
  --no-lighthouserc` (in `apps/web`) -> accessibility 1, performance 0.75, best practices 0.96, SEO 0.92, CLS 0;
  report copied out, `apps/web/.lighthouseci/` restored with `git checkout` and `git clean`
- `gh run list --branch 014-info-page` -> two runs on 2026-12-18; the latest (`9953b1e`) succeeded
- Not re-run: the UI suite (`pnpm --filter @modular-house/ui test`) and the API suite (optional for this review).
- Revert test: not applicable; T24 adds no code or tests.

**Typing audit:** `any` found: none in code (the grep hits are the English word "any" in
`launch-checklist.md`). `unknown` uses: none.

**Diff audit:** `git diff --name-only 8199094 aa8c210` lists 3 files (`T24-release-checks/change-log.md`,
`T24-release-checks/launch-checklist.md`, `implementation-script.md`); each is named in the change log: yes.
Dependency or lockfile changes: none.

**Findings:**
1. `specs/014-info-page/T24-release-checks/launch-checklist.md`, section 3 - nit - the T19 item "check the link's
   spacing under the Quality & Trust image at 1440, 834 and 390 widths (T23)"
   (`T19-how-we-build-links/change-log.md`, newest entry, "Open for the owner") is not carried, and no T23 log
   records the check. Add it as a manual row, or cite where it was checked.
2. Same section - nit - the T13 item "a deep link to a middle layer ends on the last layer on a page with too little
   content below the explorer; confirm in the phase 6 manual check" (`T13-layer-explorer/change-log.md`, "Open
   for the owner") is not carried. The How We Build page is not expected to hit it, but the log asked for a manual
   confirmation; add it to section 2 or record it as confirmed.
3. `launch-checklist.md:4` and row 4.4 - nit - "The branch is not pushed; the CI pipeline has not run on any of this
   work" and "CI has not run on this branch" are inaccurate: `origin/014-info-page` holds 27 commits of the
   feature (head `9953b1e`), and `gh run list` shows CI runs on 2026-12-18, the latest green. What holds is that
   the 88 later commits, including T20's "Verify build" and "Verify sitemap" steps, have not run in CI. Reword;
   the action asked (push and watch) is unchanged.
4. `launch-checklist.md`, section 5, `verify:build` row - nit - "11 routes" is the count of PASS lines; the script
   verifies 8 routes plus `404.html` and two favicons. Reword to "8 routes, 404 page and favicons".
5. `launch-checklist.md`, rows 3.2 to 3.15 and 2.x - nit - references such as `T23-responsive-a11y/change-log.md`
   or "decision 10 in the script" omit the `specs/014-info-page/` directory (stated once in the header) and the
   section of the cited log (Reviewer instructions, step 4). Add "Open for the owner" (or the named section) and
   write the script's section as "Decisions already made", item 10.
