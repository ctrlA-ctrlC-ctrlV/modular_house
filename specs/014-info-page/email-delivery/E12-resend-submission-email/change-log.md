# Change log: E12 Resend emails for a submission

## [2026-12-22T16:40:00+00:00] - feat(api): resend a submission's internal notification from the admin API

**Outcome sought:** `POST /admin/submissions/:id/resend-email`, guarded by `requirePermission` for submissions, runs
the internal notification only (owner input "Resend scope"); it writes the new `email_log` with `resentAt`, records
an audit row and returns the new `EmailResultLog`; at most one resend sends at a time.
**Sources:** plan.md, section "5. Recovery and rollout"; `apps/api/src/services/submissions.ts`
(`sendInternalNotification`, `processSubmission`); `apps/api/src/routes/admin/submissions.ts`;
`apps/api/src/middleware/requirePermission.ts`; `apps/api/src/services/auditLog.ts`; `apps/api/src/seed/seedData.ts`.

### Red
- Test: `apps/api/tests/integration/submission-email-resend.test.ts` (new, 7 tests)
- Failure seen: the route did not exist, so every request reached the not-found handler
  (`Route POST /admin/submissions/<id>/resend-email not found`); the success, failure, 400, 403 and serialisation
  cases failed, while the 404 and 401 cases passed for that reason alone.

### Green
- Files changed:
  - `apps/api/src/lib/serial-task-queue.ts` (new: `SerialTaskQueue`) and `src/lib/__tests__/serial-task-queue.test.ts`
    (new, 2 tests)
  - `apps/api/src/services/submission-email-resend.ts` (new: `SubmissionEmailResendService`,
    `SubmissionNotFoundError`, `CUSTOMER_MATCH_WINDOW_MS`, the shared `submissionEmailResendService`)
  - `apps/api/src/routes/admin/submission-email-resend.ts` (new: `createSubmissionEmailResendRouter`)
  - `apps/api/src/app.ts`: mounts the new router at `/admin/submissions`, after the existing submissions router,
    which is unchanged
  - `apps/api/src/services/auditLog.ts`: new action `SUBMISSION_EMAIL_RESENT` (additive)
  - `apps/api/src/types/submission.ts`: `emailLogSchema` gains the optional `resentAt` (additive; existing rows
    still parse)
  - `specs/014-info-page/email-delivery/tasks.md` (E12 ticked)
- Passing run: `npx vitest run tests/integration/submission-email-resend.test.ts` -> `Tests 7 passed (7)`

### Checks
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0; `npx tsc --noEmit -p tsconfig.test.json` -> no errors
- `npx vitest run` (apps/api) -> `Test Files 76 passed (76)`, `Tests 688 passed (688)`

### Deviations
- Permission: `submissions:export`, not a new permission. The seed defines submissions `view` and `export` only;
  adding a permission would need a seed change, which CD does not run. `export` holders (super_admin, admin,
  editor) can already download every submission, so they may also send one to the team again; `viewer` (view
  only) gets 403.
- Status codes: 200 when the mail server accepted the email; 502 with the failed `EmailResultLog` when it did not
  (the request worked but the upstream refused); 404 for an unknown id; 400 for an id that is not a UUID.
- Quote number: `Submission` and `Customer` share no foreign key; both rows come from the same transaction. The
  service matches the customer by the payload's email address and the closest `createdAt` within 60 seconds
  (`CUSTOMER_MATCH_WINDOW_MS`). With no match the generic notification template is used.
- `email_log`: the new internal result replaces the old one, the original `customer` result, `processedAt` and
  `totalDurationMs` are kept, and `resentAt` is set. A missing or malformed previous log is replaced.
- Serialisation is in-process (`SerialTaskQueue` on the shared service): the API runs as a single container, so
  one queue covers every request. The send itself still goes through `MailerService`, with its retries and health
  outcomes, so a resend during an outage also feeds the E08 monitor.
- The audit row uses `entity: 'submission'` and the submission id; logs carry ids, status and attempts only, no
  customer data.

### Open for the owner
- There is no admin UI button yet; the endpoint is called directly (for example from the E13 follow-up list). A
  button on the submissions page would be a follow-up task.
