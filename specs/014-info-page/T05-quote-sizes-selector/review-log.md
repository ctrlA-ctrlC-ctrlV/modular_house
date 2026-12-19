# Review log: T05 Quote sizes derived from the product catalogue

## 2026-12-18 - T05 (baseline: f4793b3, reviewed: 6f930ba)

T05 - PASS-WITH-NITS - the selector, default id and label meet the outcome and both "Done when" lines
hold when tested by hand; the price-literal guard misses some literal shapes, which matters for later tasks

**Done when, line by line:**
- [x] Changing a product price makes no How We Build test fail except by design - changed
  `basePriceCentsInclVat` of the second product in `apps/web/src/data/configurator-products.ts:481` from
  `4_345_000` to `4_399_900` and ran `npx vitest run src/data/__tests__/how-we-build` (in `apps/web`) ->
  `Test Files 3 passed (3)`, `Tests 33 passed (33)`; file restored with `git checkout`. Every expected value
  in `how-we-build-sizes.test.ts` is read from `CONFIGURATOR_PRODUCTS`; the only literal checked is the
  label `'The Studio (25m²)'`, which is the task's own example.
- [x] No price literal appears in any How We Build file - the guard test
  (`how-we-build-sizes.test.ts:134-145`) passes on the current tree. Appending
  `// from €43,450 and price: 4345000` to `apps/web/src/data/how-we-build-sizes.ts` made it fail
  (`... how-we-build-sizes.ts matches /€\s?\d/: expected true to be false`); restored with `git checkout`.
  Some literal shapes are not caught (finding 1).
- [x] Outcome: `selectQuoteSizes()` returns `ReadonlyArray<QuoteSize>` with `id` = slug, `name`, `areaM2`,
  `priceCents`, `inStock`, in catalogue order (`how-we-build-sizes.ts:51-61`); `formatRoomSizeLabel`
  returns `"<name> (<area>m²)"` (`:69-71`); `DEFAULT_QUOTE_SIZE_ID = 'studio-25'` (`:42`) and the test checks
  that it names a catalogue product.
- [x] Tests first: the test file covers one size per product, field equality with the product data, the
  default id and the label format, plus a repricing case and an unset stock flag.

**Re-run by the reviewer:**
- `npx vitest run src/data/__tests__/how-we-build-sizes.test.ts` (in `apps/web`) -> `Tests 8 passed (8)`.
- Same command with `how-we-build-sizes.ts` moved aside -> `Failed to resolve import "../how-we-build-sizes"`,
  `Test Files 1 failed (1)`; file restored. Matches the change log's Red line.
- `pnpm --filter @modular-house/web typecheck` (both `tsconfig.json` and `tsconfig.node.json`) -> exit 0.
- `pnpm --filter @modular-house/web lint` -> exit 0.
- `npx vitest run` (in `apps/web`, full suite) -> `Test Files 72 passed (72)`, `Tests 617 passed (617)`.
- Guard probes, each line appended to `how-we-build-sizes.ts` and then restored:
  `const STUDIO_CENTS = 4345000;` -> passes (not caught); `priceCents={4345000}` -> passes (not caught);
  `// EUR 43450` -> passes (not caught); `// 43450 euro` -> passes (not caught);
  `amountCents: 4_345_000` -> fails (caught).

**Typing audit:** `git diff f4793b3 6f930ba | grep -nE "\bany\b|as unknown as|@ts-(ignore|expect-error)"`
returns 8 hits, all the English word "any" in comments, test names or logs; no `any` type. No `as`
casts, no non-null `!` (the test narrows `find()` with `if (!studio) return;` at
`how-we-build-sizes.test.ts:124`). `unknown` uses: none. `QuoteSize` is an exported `interface` with a
JSDoc line on every member; the selector returns `ReadonlyArray<QuoteSize>` and accepts
`ReadonlyArray<HydratedProduct>`.

**Comments and references:** both new files open with a documentation header (purpose, architecture,
extension points in the module; purpose, rules checked, sources in the test). Comments are factual and
impersonal. Every document reference names the document, its directory and its section (for example
`specs/014-info-page/plan.md, section "1. Data Model", "Sizes and prices are not duplicated"`). The header
claim that the module "can be read from any build context" holds: its only imports are
`configurator-products.ts` and two type files, all UI-free (`configurator-products.ts` is already in
`tsconfig.node.json`).

**Deviations, judged:**
- Optional product list parameter on `selectQuoteSizes` - accepted. It keeps the shared catalogue
  unmutated in tests and is an open-for-extension seam; the default keeps the task's call shape.
- `QuoteSize` in `apps/web/src/types/how-we-build.ts` - accepted. The task names no location; this is the
  UI-free page types file from "Decisions already made" item 1, and the header gains an extension point line.
- `inStock: product.inStock === true` - accepted; the catalogue field is optional and the change log cites
  the same rule in `routes-metadata.ts`.

**Diff audit:** `git diff --name-only f4793b3 6f930ba` lists 5 files:
`apps/web/src/data/__tests__/how-we-build-sizes.test.ts`, `apps/web/src/data/how-we-build-sizes.ts`,
`apps/web/src/types/how-we-build.ts`, `specs/014-info-page/T05-quote-sizes-selector/change-log.md`,
`specs/014-info-page/implementation-script.md` (T05 ticked and a note added); each is named in the change
log: yes. Dependency or lockfile changes: none.

**Findings:**
1. `apps/web/src/data/__tests__/how-we-build-sizes.test.ts:54-60` - nit. The price-literal patterns miss
   an unseparated cents literal outside an object key (`const STUDIO_CENTS = 4345000;`), a JSX prop
   (`priceCents={4345000}`, `=` rather than `:`) and prices written with "EUR" or "euro". The page
   component (T17) and the size picker are the places these shapes would appear. Asked: add patterns for
   `price\w*\s*=\s*\{?\s*\d`, `\bEUR\s?\d` / `\d\s?euro`, and a bare integer of six or more digits
   (`\b\d{6,}\b`), or record in the change log why these shapes are out of scope.
2. `apps/web/src/data/__tests__/how-we-build-sizes.test.ts:57` - nit. The thousands pattern
   `\b\d{1,3}(?:,\d{3})+\b` also matches non-price copy such as "2,400 mm" (with a space), which build
   specification text on this page may contain later. It passes today. Asked: note the possible false
   positive in the pattern's JSDoc so a later failure is not misread, or tie the pattern to a currency or
   price context.
3. `apps/web/src/data/__tests__/how-we-build-sizes.test.ts:66-76` - nit. The guard scans only files under
   `apps/web/src` whose names contain `how-we-build` or `HowWeBuild`. The size picker planned for
   `packages/ui` (plan section "3.2 New components", `SizeQuotePicker`) is outside the scan. It receives
   prices through props, so the risk is low. Asked: when that component lands, extend the scan or record
   that the UI component is covered by its props contract.
4. `specs/014-info-page/T05-quote-sizes-selector/change-log.md` ("Red") - nit. The Red line gives
   "whole file" in place of a test name; acceptable because the failure is the missing module, but the
   template asks for a test name.
