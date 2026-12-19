# Review log: T05A The enquiry API accepts the House Extensions and How We Build pages

## 2026-12-18 - T05A (baseline: d1165fa, reviewed: be22367)

T05A - PASS-WITH-NITS - `how-we-build` and `house-extensions` are accepted, the new test fails with 400 without the change, and the full API suite passes; only change-log wording is inaccurate.

**Done when, line by line:**
- [x] Prerequisite: `d5d6700` cherry-picked - `ea10a90` exists on `014-info-page`; `diff <(git show d5d6700 --format=) <(git show ea10a90 --format=)` prints nothing, so the patches are identical (`apps/api/src/types/submission.ts`, `apps/api/tests/contract/submissions.enquiry.spec.ts`).
- [x] `SOURCE_PAGE_OPTIONS` also includes `how-we-build` - `apps/api/src/types/submission.ts:20`.
- [x] Test next to the `house-extensions` test, with `sourcePage: 'how-we-build'` and `preferredProduct: 'Garden Room'` - `apps/api/tests/contract/submissions.enquiry.spec.ts:445-469`, directly after the `house-extensions` test (line 413). It also asserts `submissionData.sourcePage` and `sourcePageSlug`.
- [x] The test fails with 400 before the change - with `apps/api/src/types/submission.ts` replaced by `git show ea10a90:apps/api/src/types/submission.ts`, the run reports `Error: expected 200 "OK", got 400 "Bad Request"` for that test only (`1 failed | 32 passed`). File restored with `git checkout`; tree clean.
- [x] The test passes with the API suite run as in "Checks before finishing a phase" - see re-runs below.
- [x] No other code enumerates the list - `grep -rnE "SOURCE_PAGE_OPTIONS|sourcePage(Slug)? *(===|!==|==)"` over `apps/api/src`, `apps/web/src` and `packages/ui/src` finds only `z.enum(SOURCE_PAGE_OPTIONS)` (`apps/api/src/types/submission.ts:78`) and the `=== 'configurator'` / `=== 'bespoke'` checks in `apps/api/src/services/submissions.ts:428-429` and `:678-679`. `apps/web/src/lib/apiClient.ts:225` types `sourcePage` as `string`, so the web client needs no change. No OpenAPI or JSON copy of the enum was found.
- [x] Column is `VarChar(50)`, no migration needed - `apps/api/prisma/schema.prisma:138` (`Customer.sourcePage String? ... @db.VarChar(50)`); `Submission.sourcePageSlug` is `VarChar(255)` (line 97). `how-we-build` is 12 characters. No migration in the diff.

**Re-run by the reviewer:**
- `npx vitest run tests/contract/submissions.enquiry.spec.ts` (in `apps/api`) -> `Tests 33 passed (33)`
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` (local database on port 5434 reachable) -> `Test Files 63 passed (63)`, `Tests 543 passed (543)`
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0

**Typing audit:** `any` found: none (`git diff d1165fa be22367 | grep -nE "\bany\b|as unknown as|@ts-(ignore|expect-error)"` returns no code hits; the only `unknown` matches are the English word in a comment and a test name). `unknown` uses: none.

**Diff audit:** `git diff --name-only d1165fa be22367` lists 4 files (`apps/api/src/types/submission.ts`, `apps/api/tests/contract/submissions.enquiry.spec.ts`, `specs/014-info-page/T05A-enquiry-source-pages/change-log.md`, `specs/014-info-page/implementation-script.md`); each is named in the change log: yes (the first two under both "Prerequisite" and "Green"). Dependency or lockfile changes: none.

**Comment and reference check:** The new test comment names the document, directory and section (`specs/014-info-page/implementation-script.md`, section "Decisions already made", item 7). The change log's "Sources" name document, directory and section. Comments are factual, third person, no emoji.

**Findings:**
1. `specs/014-info-page/T05A-enquiry-source-pages/change-log.md:37-39` - nit - "the only value comparisons are the two `=== 'bespoke'` checks ... (lines 429 and 679)" omits the `=== 'configurator'` checks on lines 428 and 678 of `apps/api/src/services/submissions.ts`, which the task text itself names. The conclusion (no enumeration of the list) still holds. Fix asked for: name both comparisons.
2. `specs/014-info-page/T05A-enquiry-source-pages/change-log.md:3` - nit - entry time `2026-12-18T18:10:00+00:00` is later than the task commit (`2026-12-18T15:09:23Z`). Fix asked for: use the actual session time.
3. `apps/api/src/types/submission.ts:12` - nit - "The column is VarChar(50)" does not say which column or where it is defined. Fix asked for: name it, for example "`Customer.sourcePage` in `apps/api/prisma/schema.prisma` is VarChar(50)".
4. `apps/api/prisma/schema.prisma:137` - nit, pre-existing, outside the task - the doc comment on `Customer.sourcePage` lists only "contact", "landing", "garden-room" and "configurator"; it already missed `bespoke` and now also misses `house-extensions` and `how-we-build`. Not blocking (no migration is allowed in this task, and the comment has no runtime effect); worth correcting the next time the schema is touched.
