# Change log: T05A The enquiry API accepts the House Extensions and How We Build pages

## [2026-12-18T18:10:00+00:00] - fix(api): accept enquiries from the how we build quick form

**Outcome sought:** `SOURCE_PAGE_OPTIONS` also includes `how-we-build`. No other code enumerates the list,
and the database column is `VarChar(50)`, so no migration is needed.
**Sources:** `specs/014-info-page/implementation-script.md`, section "Decisions already made", item 7, and
section "Worklist", task T05A; `apps/api/src/types/submission.ts` (`SOURCE_PAGE_OPTIONS`);
`apps/web/src/routes/HouseExtension.tsx` (`handleEnquirySubmit`).

### Prerequisite
- `git log --oneline --grep "house extensions quick form"` found nothing on `014-info-page`, so commit
  `d5d6700` ("fix(api): accept enquiries from the house extensions quick form", branch
  `fix/house-extension-enquiries`) was cherry-picked first, without conflicts, as `ea10a90`. It adds
  `house-extensions` to `SOURCE_PAGE_OPTIONS` and two tests in `submissions.enquiry.spec.ts`.

### Red
- Test: `apps/api/tests/contract/submissions.enquiry.spec.ts` - `POST /submissions/enquiry - Contract Tests >
  Required field validation errors > should accept the how-we-build source page used by the quick enquiry form`
- Failure seen: `Error: expected 200 "OK", got 400 "Bad Request"` (validation log: `Invalid enum value.
  Expected 'contact' | 'landing' | 'garden-room' | 'house-extensions' | 'configurator' | 'bespoke', received
  'how-we-build'`)

### Green
- Files changed: `apps/api/src/types/submission.ts` (`how-we-build` added after `house-extensions`, comment
  names its sender and notes that no migration is needed); `apps/api/tests/contract/submissions.enquiry.spec.ts`
  (new test next to the `house-extensions` test, with `preferredProduct: 'Garden Room'`, a "Preferred room
  size: ..." message, and assertions on `submissionData.sourcePage` and `sourcePageSlug`);
  `specs/014-info-page/implementation-script.md` (T05A box ticked); this change log
- Passing run: `npx vitest run tests/contract/submissions.enquiry.spec.ts` (in `apps/api`) ->
  `Tests  33 passed (33)`

### Checks
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` (local database on port 5434
  reachable) -> `Test Files 63 passed (63)`, `Tests 543 passed (543)`
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0
- `grep -rn "SOURCE_PAGE_OPTIONS\|'bespoke'" apps/api/src`: the only value comparisons are the two
  `=== 'bespoke'` checks in `apps/api/src/services/submissions.ts` (lines 429 and 679), as the task states.

### Deviations
- none

### Open for the owner
- The cherry-picked `ea10a90` duplicates `d5d6700` on `fix/house-extension-enquiries`; if that branch is
  merged to `main` first, Git will treat the two as the same change when `014-info-page` is merged.
- CI also needs `db:seed`; the local database already had it.
