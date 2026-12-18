# Change log: T22 Wire analytics on the page

## [2026-12-18T22:30:00+00:00] - test(web): exempt only dataLayer in the promo banner analytics scan

**Outcome sought:** close nit 1 of `review-log.md` (2026-12-18, PASS-WITH-NITS).
**Sources:** `specs/014-info-page/T22-analytics-wiring/review-log.md`, findings 1 and 2.

### Red
- Mutation: appending `// window.gtag` to `packages/ui/src/components/PromoBanner/PromoBanner.tsx` passed
  the scan before this change (whole-file exemption). After it, the scan fails with
  `+ "components/PromoBanner/PromoBanner.tsx: gtag"`; the file was restored.

### Green
- Files changed: `apps/web/src/test/routes/how-we-build.test.tsx` (`PRE_EXISTING_TRANSPORT_FILES`
  replaced by `PRE_EXISTING_TRANSPORT_EXEMPTIONS`, a per-file list of exempt identifiers that holds only
  `dataLayer` for the two PromoBanner files; offenders are reported as `<path>: <identifier>`)
- Passing run: `npx vitest run src/test/routes/how-we-build.test.tsx` (in `apps/web`) -> `Tests 19 passed (19)`

### Checks
- `npx tsc --noEmit` and `npx eslint src/test/routes/how-we-build.test.tsx` (in `apps/web`) -> clean

### Deviations
- Nit 2 (no test of the `layer_view` field mapping) is left open: covering it needs a mocked
  `LayerExplorer` at page level. The manual GA DebugView check below covers it.

### Open for the owner
- none beyond the entry below

## [2026-12-18T22:10:00+00:00] - feat(web): send the how we build analytics events from the page

**Outcome sought:** `HowWeBuild.tsx` passes thin callbacks from T21 to `LayerExplorer`, `BuilderChecklist`
and `SizeQuotePicker`. No UI package file mentions `gtag`, `dataLayer` or `trackEvent`.
**Sources:** `specs/014-info-page/plan.md`, section "5. Analytics" (event table) and section "Design
Principles", item 1 (analytics as injected callbacks); `specs/014-info-page/implementation-script.md`,
section "Worklist", task T22; `apps/web/src/analytics/events.ts` (T21).

### Red
- Test: `apps/web/src/test/routes/how-we-build.test.tsx` - section "ANALYTICS WIRING", five cases
- Failures seen:
  - `AssertionError: expected "vi.fn()" to be called with arguments: [ 'tab_view', { tab: 'wall' } ]`
  - `AssertionError: expected "vi.fn()" to be called with arguments: [ 'size_pick', { size: 'compact-15' } ]`
  - `AssertionError: expected "vi.fn()" to be called with arguments: [ 'quote_click', …(1) ]` (picked
    size and default size cases)
  - `AssertionError: expected "vi.fn()" to be called with arguments: [ 'checklist_copy', {} ]`
- The isolation scan (section "UI PACKAGE ISOLATION") passed on its first correct run, because the UI
  package already met the rule. Checked instead by mutation: appending `// window.gtag` to
  `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.tsx` made it fail naming that file
  (`+ "components/SizeQuotePicker/SizeQuotePicker.tsx"`); the file was then restored.

### Green
- Files changed:
  - `apps/web/src/routes/HowWeBuild.tsx`: new section "ANALYTICS CALLBACKS" with six module-scope
    wrappers (`trackTabView`, `trackLayerView`, `trackReachedEnd`, `trackChecklistCopy`,
    `trackSizePick`, `trackQuoteClick`), passed to `onTabChange`, `onLayerView`, `onReachedEnd`,
    `onCopy` and `onSizePick`; `handleQuoteRequest` records `quote_click` before opening the form.
    Header comment updated.
  - `apps/web/src/test/routes/how-we-build.test.tsx`: mocked `trackEvent`; six wiring tests (the four
    named, plus quote click with the default size and "nothing sent on first render"); a source scan of
    `packages/ui/src`.
- Passing run: `npx vitest run src/test/routes/how-we-build.test.tsx` (in `apps/web`) ->
  `Tests 19 passed (19)`

### Checks
- `pnpm --filter @modular-house/web test:run` -> `Test Files 77 passed (77)`, `Tests 678 passed (678)`
- `pnpm --filter @modular-house/ui test` -> `Test Files 65 passed (65)`, `Tests 420 passed | 1 skipped (421)`
- `pnpm lint` -> exit 0
- `pnpm typecheck` -> exit 0
- `pnpm build` -> exit 0
- `pnpm --filter @modular-house/web verify:build` -> `All verified routes passed checks.`
- `pnpm --filter @modular-house/web verify:sitemap` -> `Verification SUCCESS. All routes are present in the sitemap.`

### Deviations
- **Isolation scan exempts two pre-existing files.** `packages/ui/src/components/PromoBanner/PromoBanner.tsx`
  and `PromoBanner.test.tsx` (feature 011-sales-discount) push a Tag Manager event to `window.dataLayer`.
  A scan of all of `packages/ui/src` with no exemption cannot pass without changing PromoBanner, which is
  outside the worklist (section "Rules"). The test scans the whole package for `gtag`, `dataLayer` and
  `trackEvent` and allows exactly those two files by name (`PRE_EXISTING_TRANSPORT_FILES`), so any new
  file that mentions them fails.
- **`layer_view` and `reached_end` are wired but not tested at page level.** Both depend on scroll
  position (IntersectionObserver) and a one-second dwell, which the jsdom stubs in
  `apps/web/src/test/setup.ts` do not drive. The page wrappers are one-line mappings; the firing rules are
  covered by the `LayerExplorer` browser tests in `packages/ui`.
- The scan keeps only regular files: `packages/ui/src` contains directories named `*.test.tsx` under
  `__screenshots__`.

### Open for the owner
- Should PromoBanner's `dataLayer` push move behind a callback prop as well, so that the UI package has no
  analytics transport at all? Doing so would remove the two exemptions. It is a change to a shipped
  component and was not made here.
- `layer_view` and `reached_end` reaching GA can be checked by hand: with "Accept All" chosen, open
  `/how-we-build`, scroll through one part, and watch the GA DebugView or the `collect` requests.
