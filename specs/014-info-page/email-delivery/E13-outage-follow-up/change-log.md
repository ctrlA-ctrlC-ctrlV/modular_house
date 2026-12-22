# Change log: E13 Follow-up list for the outage window

## [2026-12-22T12:00:00+00:00] - docs(email-delivery): point the e13 follow-up at the export button

**Outcome sought:** the owner asked for an Export CSV button in the admin app (2026-12-22) so the follow-up
does not depend on DevTools and curl.
**Sources:** owner request, 2026-12-22; `apps/api/src/routes/admin/submissions.ts` line 31 (export route and
permission); `apps/web/src/admin/auth/apiClient.ts` (`authenticatedFetch`).

### Red
- Code commit `bc27e18` (`feat(web): add an admin submissions page with a csv export button`), test-first:
  - `apps/web/src/admin/submissions/downloadSubmissionsCsv.test.ts` (6 tests): failed with the module
    missing (`Failed to resolve import "./downloadSubmissionsCsv.js"`).
  - `apps/web/src/admin/pages/Submissions.test.tsx` (7 tests): failed with the module missing.
  - `apps/web/src/admin/shell/AppShell.test.tsx` - `renders a "Submissions" navigation link to the
    submissions page`: failed with no matching link.

### Green
- Files changed in `bc27e18`:
  - `apps/web/src/admin/submissions/downloadSubmissionsCsv.ts` (new: authenticated download with injected
    fetch, save and clock; typed `SubmissionsExportError` with reasons `unauthorized`, `forbidden` and
    `failed`);
  - `apps/web/src/admin/pages/Submissions.tsx` (new: the page, Export CSV shown only with
    `submissions:export`, busy state, plain-language `role="alert"` errors, personal-data notice);
  - `apps/web/src/admin/shell/Sidebar.tsx` (Submissions nav entry appended after Analytics);
  - `apps/web/src/App.tsx` (`/admin/submissions` route inside the guarded shell);
  - the three test files above.
- Files changed in this commit: `follow-up.md` (step 2 offers the button once deployed, with the DevTools
  and curl route kept until then; step 6 covers both file names), this change log.
- Passing run: `pnpm --filter @modular-house/web test:run` -> 79 files, 693 tests passed.

### Checks
- `pnpm --filter @modular-house/web lint` -> clean.
- `pnpm --filter @modular-house/web typecheck` -> clean.
- `pnpm --filter @modular-house/web build` -> succeeded (prerender and sitemap complete).
- Not checked in a browser: signing in locally needs the emailed verification code.

### Deviations
- The page and button are outside `tasks.md`. The owner asked for them on 2026-12-22.
- None of this is live until `fix/email-delivery` is merged and deployed. Until then the follow-up uses the
  manual route.

### Open for the owner
- After deployment, sign in, open Submissions and click Export CSV once to confirm the download.

## [2026-12-22T10:00:00+00:00] - docs(email-delivery): clarify how the e13 export token is obtained

**Outcome sought:** the owner could not find the `Authorization` header in Chrome's Network tab. The steps
must say where the token appears and when.
**Sources:** owner report, 2026-12-22 (401 on `/api/admin/auth/me` and `/api/admin/auth/refresh`, 429 on
`/api/admin/auth/resend-code`); `apps/web/src/admin/auth/apiClient.ts` (in-memory token, attached only after
sign-in; refresh cookie rotated on each use); `apps/web/src/admin/analytics/useAnalytics.ts` (requests to
`/admin/analytics/overview` and `/admin/analytics/realtime`).

### Red
- Not applicable (records only). The related code fix is a separate commit, `0c1b777`
  (`fix(web): call the submissions csv export at its served path`), test-first in
  `apps/web/src/lib/apiClient.test.ts` ("should export submissions to CSV": failed on the old
  `/admin/submissions/export` path, passes on `/export.csv`).

### Green
- Files changed: `follow-up.md` (step 1 states that the token exists only after the verification code is
  accepted, that the 401 responses before sign-in are expected, and which analytics request carries the
  header; step 2 uses the production URL `https://modularhouse.ie/api/...` and records the client path fix),
  this change log.

### Checks
- `pnpm --filter @modular-house/web exec vitest run src/lib/apiClient.test.ts` -> 32 passed.
- `pnpm --filter @modular-house/web lint` and `typecheck` -> clean.

### Deviations
- The web client path fix (`0c1b777`) is outside `tasks.md`; the owner asked for it on 2026-12-22. No admin
  page calls the method, so the follow-up still uses the endpoint directly.

### Open for the owner
- The 429 on `resend-code` is the login-code throttle (60 seconds between codes, at most 5 codes per 15
  minutes). Wait for it to clear, then sign in again and check the inbox and spam folder for the code.

## [2026-12-21T18:00:00+00:00] - docs(email-delivery): fix the e13 follow-up retrieval route after review

**Outcome sought:** review finding 1 (blocking) in `review-log.md`: replace the admin-panel steps with a
retrieval route that exists, note the personal-data handling of that route, and record the owner's
reconfirmation.
**Sources:** `E13-outage-follow-up/review-log.md`, finding 1; `apps/web/src/App.tsx` (admin routes, lines 456
to 496: login, two-factor, password reset, settings and analytics only); `apps/api/src/app.ts` line 73 (mounts
`/admin/submissions`); `apps/api/src/routes/admin/submissions.ts` line 31 (`GET /export.csv`,
`requirePermission('submissions', 'export')`); `apps/api/src/services/submissionsExport.ts` (CSV columns);
`apps/web/src/lib/apiClient.ts` line 408 (calls `/admin/submissions/export`).

### Red
- Not applicable (records only).

### Green
- Files changed: `follow-up.md` (scope, affected-submissions, approach and reasons sections no longer refer
  to an admin Submissions page; steps rewritten around the authenticated CSV export, with matching against
  the 9 failed ids and deletion of the file afterwards; sign-off records the owner's reconfirmation),
  `tasks.md` (E13 note names the CSV export route), this change log.
- Review nits (fix-round review): `follow-up.md` step 2 writes the export to `$HOME/submissions.csv`,
  outside the repository, instead of the current folder; this entry's file list now names `tasks.md`.

### Checks
- `grep -n "admin panel" E13-outage-follow-up/follow-up.md` -> no matches.
- `grep -nE "@[a-z0-9-]+\.[a-z]|[0-9a-f]{8}-[0-9a-f]{4}-" E13-outage-follow-up/follow-up.md` -> no matches.
- Owner reconfirmed on 2026-12-21: manual contact, with the data read through the CSV export.

### Deviations
- The first entry wrongly assumed that the admin web app lists submissions. The approach (manual contact) is
  unchanged; only the retrieval route changed, and the owner reconfirmed it.
- The web client's export call (`/admin/submissions/export`, without `.csv`) does not match the API route. It
  predates this task and is outside `tasks.md`, so it is recorded, not fixed.

### Open for the owner
- Fixing the web client's export path, or adding an admin Submissions page, would need a task outside
  `tasks.md`. (Path fixed on 2026-12-22 at the owner's request, commit `0c1b777`.)
- Delete the exported CSV after the follow-up.

## [2026-12-21T17:00:00+00:00] - docs(email-delivery): record the e13 outage follow-up approach

**Outcome sought:** `E13-outage-follow-up/follow-up.md` holds the command run (`email-outage-report.ts --since
<outage start>`), the number of affected submissions, and how the owner chose to handle them (E12 resend or
manual contact). Customer personal data is not committed: the list itself stays on the server or in the admin
panel.
**Sources:** `E02-diagnosis/findings.md`, sections "Outage window", "Counts" and "Follow-up";
`apps/api/scripts/email-outage-report.ts` (usage header); plan.md, section "5. Recovery and rollout";
`implementation-script.md`, owner input "Resend scope".

### Red
- Not applicable ("Tests first: none (records only)").

### Green
- Files changed: `specs/014-info-page/email-delivery/E13-outage-follow-up/follow-up.md` (new: report run,
  counts, chosen approach with reasons, steps for the team, sign-off), `specs/014-info-page/email-delivery/tasks.md`
  (E13 ticked, with a note), this change log.

### Checks
- `grep -nE "@[a-z0-9-]+\.[a-z]|[0-9a-f]{8}-[0-9a-f]{4}-" E13-outage-follow-up/follow-up.md` -> no matches
  (no email addresses or submission ids committed).
- Owner sign-off, 2026-12-21: manual contact; the E02 report run is accepted.

### Deviations
- The recorded command is the E02 run, `--since 2026-10-01`, not a new run with `--since 2026-11-17` (the
  outage start). Owner decision: the earlier run covers the whole window, and all 9 failures fall on or after
  2026-11-17, so a new run would list the same submissions.
- Phase 4 was started before Phase 3 (E07 to E12). E13 depends only on E02. E14 is held until Phase 3 is
  built, because its runbook and checklist describe the alerts, `/health/email` and the resend endpoint
  (owner decision, 2026-12-21).

### Open for the owner
- The team contacts the 9 customers (steps in `follow-up.md`); progress is tracked outside the repository.
