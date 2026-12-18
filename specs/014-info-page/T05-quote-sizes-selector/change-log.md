# Change log: T05 Quote sizes derived from the product catalogue

## [2026-12-18T17:50:00+00:00] - test(web): widen the how we build price literal guard after the T05 review

**Outcome sought:** as below; this entry answers the PASS-WITH-NITS review (`review-log.md`, 2026-12-18).
**Sources:** `specs/014-info-page/T05-quote-sizes-selector/review-log.md`, findings 1 to 4.

### Red
- Test: `how-we-build-sizes.test.ts` - `How We Build source files > contain no price literal`, against each of the
  reviewer's shapes appended to `how-we-build-sizes.ts` in turn: `const STUDIO_CENTS = 4345000;`,
  `// priceCents={4345000}`, `// EUR 43450`, `// 43450 euro`. Before this change the guard passed with each.

### Green
- Files changed: `apps/web/src/data/__tests__/how-we-build-sizes.test.ts` (patterns added for `EUR <n>`,
  `<n> euro`, numbers of five or more digits, and `price...=` JSX attributes; the comment documents the
  deliberate false positive of the thousands pattern on text such as "2,400 mm"); this change log (the Red
  line of the entry below names the tests)
- Passing run: `npx vitest run src/data/__tests__/how-we-build-sizes.test.ts` (in `apps/web`) ->
  `Tests  8 passed (8)`; with each of the four shapes appended -> `Tests  1 failed | 7 passed (8)`; file
  restored after each

### Checks
- `pnpm --filter @modular-house/web lint` and `typecheck` -> exit 0

### Deviations
- Finding 3 is carried forward to T15: the scan covers `apps/web/src` only. `SizeQuotePicker` in
  `packages/ui` receives prices through props; T15 adds its own "no price literal in the component" check, as
  its "Done when" requires.

### Open for the owner
- none

## [2026-12-18T17:20:00+00:00] - feat(web): derive the how we build quote sizes from the product catalogue

**Outcome sought:** `selectQuoteSizes()` in `apps/web/src/data/how-we-build-sizes.ts` returns
`ReadonlyArray<QuoteSize>` (`id` = product slug, `name`, `areaM2`, `priceCents`, `inStock`) from
`CONFIGURATOR_PRODUCTS`, in catalogue order, plus `formatRoomSizeLabel(size)` returning the text put into the
form's "Preferred Room Size" field, e.g. "The Studio (25m²)". The default size is `studio-25`.
**Sources:** `specs/014-info-page/plan.md`, section "1. Data Model" ("Sizes and prices are not duplicated");
`specs/014-info-page/fixing_old_bugs/improvement-plan.md`, section "2. Correct the prices given to Google";
`specs/014-info-page/fixing_old_bugs/codebase-questions.md`, "Q7. Where do prices and floor plans come
from?"; `specs/014-info-page/design/README.md`, section "Page copy outside `content.js`", Quote;
`specs/014-info-page/implementation-script.md`, section "Decisions already made", item 7.

### Red
- Test: `apps/web/src/data/__tests__/how-we-build-sizes.test.ts` - all 8 tests (`selectQuoteSizes > returns one size
  per catalogue product, in catalogue order` and the rest); the suite failed to import
- Failure seen: `Error: Failed to resolve import "../how-we-build-sizes" from
  "src/data/__tests__/how-we-build-sizes.test.ts". Does the file exist?`

### Green
- Files changed: `apps/web/src/data/how-we-build-sizes.ts` (new: `DEFAULT_QUOTE_SIZE_ID`, `selectQuoteSizes`,
  `formatRoomSizeLabel`); `apps/web/src/types/how-we-build.ts` (new `QuoteSize` interface and an extension
  point line in the header; the file stays free of the UI package);
  `apps/web/src/data/__tests__/how-we-build-sizes.test.ts` (new: one size per product in catalogue order;
  fields equal the product data; a repriced copy of the catalogue flows through; unset stock flag gives
  `false`; default id exists; label format; no price literal in any How We Build source file);
  `specs/014-info-page/implementation-script.md` (T05 box ticked); this change log
- Passing run: `npx vitest run src/data/__tests__/how-we-build-sizes.test.ts` (in `apps/web`) ->
  `Tests  8 passed (8)`
- Mutation check: appending `// from €43,450` to `how-we-build-sizes.ts` made the price-literal test fail
  (`... matches /€\s?\d/: expected true to be false`); the file was restored.

### Checks
- `pnpm --filter @modular-house/web lint` -> exit 0
- `pnpm --filter @modular-house/web typecheck` -> exit 0 (both tsconfigs)
- `pnpm --filter @modular-house/web test:run` -> `Test Files 72 passed (72)`, `Tests 617 passed (617)`

### Done when, evidence
- Changing a product price makes no How We Build test fail: every expected value in the size tests is read
  from `CONFIGURATOR_PRODUCTS`, and the repricing test passes a modified copy. No How We Build test holds a
  price.
- No price literal appears in any How We Build file: enforced by the last test, which scans every non-test
  file under `apps/web/src` whose name contains `how-we-build` or `HowWeBuild`, so the page added in T17 is
  covered too.

### Deviations
- `selectQuoteSizes` takes an optional product list (default `CONFIGURATOR_PRODUCTS`) so the repricing case
  can be tested without mutating the shared catalogue.
- `QuoteSize` lives in `apps/web/src/types/how-we-build.ts`, the UI-free page types file. The task does not
  name its location.
- `inStock` is `product.inStock === true`, matching `routes-metadata.ts`, because the catalogue field is
  optional.

### Open for the owner
- none
