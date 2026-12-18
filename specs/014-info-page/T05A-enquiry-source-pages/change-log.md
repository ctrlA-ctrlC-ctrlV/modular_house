# Change log: T05A The enquiry API accepts the House Extensions and How We Build pages

## [2026-12-18T15:13:23+00:00] - docs(api): address the T05A review nits in the source page options

**Outcome sought:** as below; this entry answers the PASS-WITH-NITS review (`review-log.md`, 2026-12-18).
**Sources:** `specs/014-info-page/T05A-enquiry-source-pages/review-log.md`, findings 1 to 4.

### Red
- Not applicable: comment and log changes only.

### Green
- Files changed: `apps/api/src/types/submission.ts` (the comment names the column, `Customer.sourcePage` in
  `apps/api/prisma/schema.prisma`); this change log (finding 1: the `=== 'configurator'` checks added to the
  "Checks" line below); the change logs of T01, T02, T03, T04, T05 and T05A (entry times, see Deviations)
- Passing run: `npx vitest run tests/contract/submissions.enquiry.spec.ts` (in `apps/api`) ->
  `Tests  33 passed (33)`

### Checks
- `pnpm --filter @modular-house/api lint` and `typecheck` -> exit 0

### Deviations
- Finding 2 applied beyond T05A: the entry times in the T02 to T05A change logs (and the T01 nit entry) were
  estimates written by hand, not the real times. Each entry header now carries the commit time of the
  commit it describes (`git log -1 --format=%cI <commit>`). Entry text is unchanged.

### Open for the owner
- Finding 4: the comment on `Customer.sourcePage` in `apps/api/prisma/schema.prisma` (line 137) lists only
  contact, landing, garden-room and configurator; it already lacked `bespoke` before this task. Left
  unchanged because schema edits are outside T05A; worth updating with the next schema change.

## [2026-12-18T15:09:23+00:00] - fix(api): accept enquiries from the how we build quick form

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
- `grep -rn "SOURCE_PAGE_OPTIONS\|'bespoke'" apps/api/src`: the only value comparisons are the
  `=== 'configurator'` and `=== 'bespoke'` checks in `apps/api/src/services/submissions.ts` (lines 428-429
  and 678-679), as the task states; neither is affected by a new value.

### Deviations
- none

### Open for the owner
- The cherry-picked `ea10a90` duplicates `d5d6700` on `fix/house-extension-enquiries`; if that branch is
  merged to `main` first, Git will treat the two as the same change when `014-info-page` is merged.
- CI also needs `db:seed`; the local database already had it.
