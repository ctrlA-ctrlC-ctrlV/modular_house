# Change log: T20 Build verification in CI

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
