# Change log: T20 Build verification in CI

## [2026-12-18T21:30:00+00:00] - fix(ui): keep the quote picker phone link light on hover

**Outcome sought:** as the first entry; this entry answers the PASS-WITH-NITS review (`review-log.md`, top entry,
2026-12-18), findings 1 and 2.
**Sources:** `specs/014-info-page/T20-build-verification/review-log.md`, findings 1 to 3;
`apps/web/src/styles/style.css` (global `a:hover` rule).

### Red
- Test: `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.test.tsx` - `host page styles > keeps the phone
  link light on hover` (the host rules now include `a:hover`; the link is hovered through the browser)
- Failure seen: `AssertionError: expected 'rgb(159, 64, 23)' to be 'rgb(255, 255, 255)'`

### Green
- Files changed:
  - `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.css`: `.size-quote-picker__phone:hover` keeps
    `--size-quote-picker-ink`, with a comment on the host rule and its contrast
  - `SizeQuotePicker.test.tsx`: the test above; `HOST_PAGE_CSS` gains the `a:hover` rule
  - `apps/web/scripts/verify-build.ts`: the basic content check is numbered "Check 5", after the new "Check 4"
  - this change log
- Passing run: `npx vitest run --project unit src/components/SizeQuotePicker` (in `packages/ui`) -> `Tests  24 passed
  (24)`

### Checks
- `pnpm lint` and `pnpm typecheck` -> exit 0
- `pnpm --filter @modular-house/ui test` -> `Tests  420 passed | 1 skipped (421)`
- `pnpm --filter @modular-house/web verify:build` -> `All verified routes passed checks.`

### Deviations
- none; review finding 4 needs no change (documented in the review log)

### Open for the owner
- Review finding 3, which predates T20: the sitemap generator reads `process.env.HOSTNAME`
  (`apps/web/scripts/sitemap-generator.ts`), while `verify:sitemap` expects `https://modularhouse.ie`. On a runner or
  container that exports `HOSTNAME`, the new "Verify sitemap" step would fail. Watch the first CI run.

## [2026-12-18T21:10:00+00:00] - ci(web): verify the prerendered pages and sitemap after the build

**Outcome sought:** `/how-we-build` added to the routes checked by `apps/web/scripts/verify-build.ts` (title,
canonical, `h1`, JSON-LD present), and `.github/workflows/ci.yml` runs `verify:build` and `verify:sitemap` after the
web build.
**Sources:** `specs/014-info-page/plan.md`, section "4. Page and Routing" ("Prerender and sitemap ...");
`specs/014-info-page/implementation-script.md`, section "Worklist", task T20; `fixing_old_bugs/codebase-questions.md`,
"Q13" (CI does not run `verify:build` or `verify:sitemap`).

### Red
- `apps/web/scripts/verify-build.ts`: `/how-we-build` added to `minimalRoutesToVerify`, with a `PAGE_EXPECTATIONS`
  entry whose title was deliberately `How We Build | Modular House`
- Run: `pnpm build` (exit 0), then `pnpm verify:build` in `apps/web`
- Failure seen: `[FAIL] /how-we-build: title is "How We Build — What’s Inside Every Modular House | Modular House",
  expected "How We Build | Modular House"`, then `Command failed with exit code 1`

### Green
- Files changed:
  - `apps/web/scripts/verify-build.ts`:
    - the header now lists the checks and the extension point
    - `PageExpectation` interface (title, canonical URL, JSON-LD types) and `PAGE_EXPECTATIONS` for `/how-we-build`
      (types `WebPage`, `BreadcrumbList`, `FAQPage`)
    - `findPageExpectationProblems` checks the exact `<title>` (entities decoded), the canonical `href`, exactly one
      `<h1>`, a JSON-LD script and each listed `@type`; every problem is printed with the route before exit 1
    - `/how-we-build` added to `minimalRoutesToVerify`
  - `.github/workflows/ci.yml`: `build` job, steps "Verify prerendered pages" (`pnpm --filter @modular-house/web
    verify:build`) and "Verify sitemap" (`pnpm --filter @modular-house/web verify:sitemap`) after "Build all packages",
    before the artifact upload; the file parses with js-yaml 4.1.1 and the step order is as listed
  - this change log
- Passing run: `pnpm verify:build` -> `[PASS] /how-we-build verified.` and `All verified routes passed checks.`;
  `pnpm verify:sitemap` -> `[PASS] Route found: /how-we-build` and `Verification SUCCESS.`

### Checks
- `pnpm lint` -> exit 0; `pnpm typecheck` -> exit 0
- `pnpm --filter @modular-house/ui test` -> `Test Files  65 passed (65)`, `Tests  417 passed | 1 skipped (418)`
- `pnpm --filter @modular-house/web test:run` -> `Test Files  76 passed (76)`, `Tests  659 passed (659)`
- `pnpm build` -> exit 0 (rebuilt after 545d311); `verify:build` and `verify:sitemap` pass on that build
- Built page checked in Chromium through `vite preview` at 1440 wide: hero, stats, explorer, checklist and quote
  sections render. That check found dark text in the quote section, fixed and recorded in
  `specs/014-info-page/T15-size-quote-picker/change-log.md`, top entry (545d311).

### Deviations
- The check is a small table (`PAGE_EXPECTATIONS`) rather than code for this one route, so later pages are added as
  data; existing routes keep their earlier checks unchanged.
- The CI change has not run on GitHub; it is committed and not pushed, as the task says.

### Open for the owner
- The first CI run after a push will show whether the `build` job passes with the two new steps.
