# Review log: T20 Build verification in CI

## 2026-12-18 - T20 (baseline: 545d311, reviewed: ea1b18a)

This entry also covers 545d311 (`fix(ui): keep the quote picker heading and summary light on host pages`), the
defect found during T20 and logged in `specs/014-info-page/T15-size-quote-picker/change-log.md`, top entry.

T20 - PASS-WITH-NITS - `/how-we-build` is verified for exact title, canonical URL, a single `h1` and its JSON-LD
types, every check fails loudly and names the route, and CI runs both verifiers between the build and the artifact
upload; 545d311 fixes the dark heading and summary with tests that fail without it. One minor finding: the picker's
phone link still loses its colour to a host page rule on hover.

**Done when, line by line:**
- [x] Outcome: `/how-we-build` added to the routes checked by `verify-build.ts` -
  `apps/web/scripts/verify-build.ts:56-57`, in `minimalRoutesToVerify`, with a `PAGE_EXPECTATIONS` entry at
  `:98-104`.
- [x] Outcome: title checked - `verify-build.ts:126-130`, exact match after `decodeHtmlEntities` (`:107-114`). The
  built page has the em dash and typographic apostrophe as raw UTF-8 and no entity in the title
  (`<title data-rh="true">How We Build — What’s Inside Every Modular House | Modular House</title>`); the only
  entities in the page are `&#x27;` and `&amp;`, both decoded, with `&amp;` decoded last so nothing is decoded twice.
  The expected string in the source carries the same characters (U+2014, U+2019).
- [x] Outcome: canonical checked - `verify-build.ts:132-138`. `[^>]*` keeps the match inside one `<link>` tag, so it
  cannot take an `href` from the next element (probed in a scratch script). It requires `rel` before `href`; React
  Helmet emits `rel` first on every built page, and the reverse order would fail loudly, not pass (finding 4).
- [x] Outcome: `h1` checked - `verify-build.ts:140-143`, `/<h1[\s>]/g` counted, exactly 1 required. Probed: matches
  `<h1>` and `<h1 class=...>`, not `<h1x>` or `<h10>`. The built page has one `<h1 class="hero-title">`.
- [x] Outcome: JSON-LD present - `verify-build.ts:145-152`, the script tag plus `WebPage`, `BreadcrumbList` and
  `FAQPage`; all three occur once in the built page.
- [x] Outcome: failures name the route - `verify-build.ts:218-228` prints every problem as
  `[FAIL] /how-we-build: ...` and then exits 1.
- [x] Outcome: CI runs `verify:build` and `verify:sitemap` after the web build - `.github/workflows/ci.yml:330-336`,
  after "Build all packages" (`:323`) and before "Upload build artifacts" (`:338`). Parsed with js-yaml 4.1.1; the
  `build` job steps in order: Checkout code, Setup Node.js, Install pnpm, Get pnpm store directory, Setup pnpm cache,
  Install dependencies, Generate Prisma Client, Build all packages, Verify prerendered pages, Verify sitemap, Upload
  build artifacts. Both scripts run with `tsx`, a devDependency of `apps/web` (`apps/web/package.json:12-13`, `:85`)
  installed by `pnpm install --frozen-lockfile`; `pnpm --filter` runs them in `apps/web`, where their
  `dist/client` paths resolve. Title, canonical and JSON-LD come from hard-coded values in
  `apps/web/src/routes-metadata.ts`, so the build job needs no extra env vars for `verify:build`; see finding 3 for
  `verify:sitemap`.
- [x] Test first: wrong title fails naming `/how-we-build` - repeated by the reviewer: expected title set to
  `How We Build | Modular House`, then `pnpm --filter @modular-house/web verify:build` ->
  `[FAIL] /how-we-build: title is "How We Build — What’s Inside Every Modular House | Modular House", expected "How We
  Build | Modular House"`, exit 1. Restored with `git checkout -- apps/web/scripts/verify-build.ts`; `git status
  --short` clean.
- [x] Done when: `pnpm build`, `verify:build` and `verify:sitemap` pass locally - `apps/web/dist` was built at 21:08,
  after 545d311, so it was reused. `verify:build` -> `[PASS] /how-we-build verified.`, `All verified routes passed
  checks.`, exit 0. `verify:sitemap` -> `[PASS] Route found: /how-we-build`, `Verification SUCCESS.`, exit 0.
- [x] Done when: CI change committed as `ci(web): ...`, not pushed - ea1b18a, one line, 65 characters, lower case, no
  full stop, no body.

**545d311, checked separately:**
- [x] `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.css:105` and `:211` set
  `color: var(--size-quote-picker-ink)` on `__heading` and `__summary-text`, with a comment saying why (`:98-102`).
- [x] The tests reproduce the host rules - `SizeQuotePicker.test.tsx:308-357` add element-level `h2` and `p` colour
  rules, the same specificity (0,0,1) as `h1..h6:not(:where(.admin-root, ...))` and `p:not(:where(...))` in
  `apps/web/src/styles/style.css:396`, `:421`.
- [x] The tests fail without the fix - CSS reverted to `545d311^`: 2 failed (`expected 'rgb(18, 20, 20)' to be
  'rgb(255, 255, 255)'`; `expected [ 'size-quote-picker__heading', …(1) ] to deeply equal []`), 21 passed. With the fix:
  23 passed. CSS restored; the `__screenshots__` folder created by the run was deleted.
- [x] Other text elements: kicker, copy, size meta and summary label set their own colour with a class rule
  (0,1,0), which beats the host `p` rule (0,0,1); size names inherit from the size button, which sets its colour.
  The phone link does not hold on hover (finding 1).
- [x] Commit message: one line, 70 characters, `fix(ui): ...`.

**Re-run by the reviewer:** `pnpm lint` -> exit 0. `pnpm typecheck` -> exit 0 (`apps/web` runs both `tsconfig.json`
and `tsconfig.node.json`, whose `include` covers `scripts`, so `verify-build.ts` is type-checked).
`npx vitest run --project unit src/components/SizeQuotePicker` (in `packages/ui`) -> `Tests 23 passed (23)`.

**Typing audit:** `git diff 545d311^ ea1b18a -- apps packages .github` adds no `any`, `as` cast, non-null `!` or
`@ts-` directive. The test narrows with `instanceof HTMLElement` and throws otherwise. `PageExpectation` and
`PAGE_EXPECTATIONS` are typed `Readonly`/`ReadonlyArray`.

**Diff audit:** ea1b18a changes 4 files (`ci.yml`, `verify-build.ts`, the T20 change log, the T20 box and note in
`implementation-script.md`); 545d311 changes 3 (`SizeQuotePicker.css`, `SizeQuotePicker.test.tsx`, the T15 change
log). Each is named in its change log. No dependency or lockfile change. The shared component changes only in CSS,
with regression tests, and no props change.

**Findings:**
1. `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.css:120-125` - minor - the phone link is exposed to
   the same class of host rule on hover. `.size-quote-picker__phone` (specificity 0,1,0) beats
   `a:not(:where(...))` (0,0,1), but `a:hover:not(:where(...))` in `apps/web/src/styles/style.css:440` is (0,1,1), so
   on hover the link turns `--brand-link-hover` (#9F4017) on the #0a0d0e ground, a contrast of about 3.0:1, below the
   4.5:1 AA text ratio. The second new test only queries `h2, p`, so it does not catch this. Pre-existing from T15,
   not caused by 545d311. Fix asked for: a `.size-quote-picker__phone:hover` rule with an explicit colour, and a test
   that adds the host `a:hover` rule (or checks `a` with a host `a` rule of the same specificity).
2. `apps/web/scripts/verify-build.ts:218` and `:230` - nit - the new block is commented "Check 4" but placed before
   the existing "Check 3: Basic content check" comment, so the numbering reads 3, 4, 3. Renumber or move the new
   block after the trailing comment.
3. `apps/web/scripts/sitemap-generator.ts:49` - info, pre-existing - the sitemap host is `process.env.HOSTNAME ||
   'https://modularhouse.ie'`, while `verify-sitemap.ts:30` expects `https://modularhouse.ie`. Steps on a
   GitHub-hosted `ubuntu-latest` runner do not normally export `HOSTNAME`, so the new CI step should pass, but a
   container job or any shell that exports `HOSTNAME` (a machine name, not a URL) would write wrong `<loc>` values
   and fail `verify:sitemap`. Worth recording under the T20 "Open for the owner" item about the first CI run; the
   generator using a variable this generic is a wider question for the owner, outside T20.
4. `apps/web/scripts/verify-build.ts:22`, `:126`, `:132` - info - the checks fail closed: an entry in
   `PAGE_EXPECTATIONS` whose path is missing from `minimalRoutesToVerify` is skipped silently (documented in the
   header), the canonical regex needs `rel` before `href`, and the title regex reads the first `<title>` in the file,
   which could be an inline SVG `<title>` if the head ever lost its own. None of these can let a wrong page pass
   except the first; driving the loop from both lists, or failing when an expectation's path is not verified,
   would close it. No change required for T20.
