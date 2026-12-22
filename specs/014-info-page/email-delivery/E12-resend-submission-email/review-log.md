# Review log: E12 Resend emails for a submission

## 2026-12-22 - E12 (baseline: 32bcd1f, reviewed: 6e331a7)

E12 - PASS-WITH-NITS - the internal-only resend endpoint is serialised, audited and keeps the customer result; tests
pass and fail on revert; the quote-number lookup is untested and there are small typing and robustness nits.

**Done when, line by line:**
- [x] `POST /admin/submissions/:id/resend-email` with `requirePermission` - `submission-email-resend.ts` (route)
  `:107-111`; mounted at `app.ts:95` after `adminSubmissionsRouter`.
- [x] Internal notification only - only `sendInternalNotification` is called; test asserts the recipients are
  `[config.mail.internalTo]`.
- [x] New `email_log` with `resentAt` - service `:175-191`; `emailLogSchema` optional `resentAt`; tests check the
  stored log and that the customer result is kept.
- [x] Audit row - `SUBMISSION_EMAIL_RESENT`, entity `submission`; test finds exactly one row.
- [x] Returns the new `EmailResultLog` - `{ submissionId, internal, resentAt }`; 200 or 502.
- [x] Serialised - `SerialTaskQueue` on the shared instance; mutation (queue bypassed) fails with
  `expected 3 to be 1`.
- [x] Tests for success, failure, 404, 403 (plus 400, 401) pass.

**Re-run by the reviewer:**
- `npx vitest run tests/integration/submission-email-resend.test.ts src/lib` -> `Tests 9 passed (9)`
- `pnpm lint`, `pnpm typecheck`, `npx tsc --noEmit -p tsconfig.test.json` -> exit 0
- `npx vitest run` (apps/api) -> `Test Files 76 passed (76)`, `Tests 688 passed (688)`
- Revert -> 5 of 7 integration tests fail (`expected 404 to be 200`); queue test fails to import; 404 and 401 pass,
  as the change log's Red note says. Restored; tree clean.
- Mutation `findQuoteNumber` -> `undefined`: all 7 pass (finding 1).
- PII scan of test-run logs: customer email, name and phone appear 0 times.

**Typing audit:** `any` found: none (`expect.any(String)`, prose). No `as`, `@ts-*` or `!`. `unknown` uses:
`submission-email-resend.ts:269,277` (`toJsonObject` round trip of internal data - finding 2); `test:132` (HTTP
response, narrowed). JSON columns narrowed by `readPayloadEmail` and `emailLogSchema.safeParse`.

**Secrets audit:** credentials, recipient addresses or message bodies in logs, health output or alert payloads:
none. The new log line carries ids, status and attempts only. The response's `EmailResultLog` may include the SMTP
`reason`, already stored in `email_log` and returned only to an authenticated admin.

**Diff audit:** `git diff --name-only 32bcd1f 6e331a7` lists 10 files; each is named in the change log: yes.
Dependency or lockfile changes: none. Open-Closed: additive changes only. Mount order verified: the submissions
router has no catch-all, so the POST falls through.

**Findings:**
1. `tests/integration/submission-email-resend.test.ts:143-186` - nit - the quote-number lookup has no test. Fix: a
   configurator or bespoke fixture asserting the sent subject or body carries the quote number; optionally a
   no-match case.
2. `src/services/submission-email-resend.ts:268-285` - nit - `toJsonObject` round-trips internal data through
   `unknown` with a loose guard. Fix: build the `Prisma.InputJsonObject` explicitly from the typed `EmailLog`.
3. `src/services/submission-email-resend.ts:188-200` - nit - a failed audit or log write after an accepted send
   answers 500, inviting a duplicate retry. Fix: catch and log (ids only) those failures after the send.
4. `src/routes/admin/submission-email-resend.ts:110` - nit (owner awareness) - `submissions:export` lets `editor`
   (seed: "read-only submissions") trigger an email and a write. Fix: record under "Open for the owner".
5. `tests/integration/submission-email-resend.test.ts:268-273` - nit - the 404 test also passes with the route
   missing. Fix: assert `res.body.message === 'Submission not found'`.
