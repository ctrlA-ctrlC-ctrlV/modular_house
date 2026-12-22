# Change log: E05 sendEmailOrThrow and EmailDeliveryError

## [2026-12-21T21:00:00+00:00] - fix(api): anchor the smtp status code and accept mailbox rejections

**Outcome sought:** the two nits in the third section of `E05-send-or-throw/review-log.md` (the review of
`cb67af0`).
**Sources:** that review log; RFC 3463 (subject 1 "Addressing Status", subject 2 "Mailbox Status").

### Red
- Test: `apps/api/src/services/__tests__/mailer.test.ts` -
  `classifies a RCPT TO failure for %s by its enhanced status code only`, for three cases:
  - a full mailbox (`552 5.2.2`): recipient-level;
  - a disabled mailbox (`550 5.2.1`): recipient-level;
  - a relay denial that quotes an IP address (`554 Relay denied for 5.1.20.4`): transport failure.
- Failure seen: `Tests 3 failed | 19 passed (22)`

### Green
- Files changed:
  - `apps/api/src/services/mailer.ts`:
    - `ENHANCED_STATUS_PATTERN` is anchored to the enhanced code that follows the reply code;
    - `5.2.1` (mailbox disabled) and `5.2.2` (mailbox full) count as recipient rejections;
    - other `5.2.x` codes (for example `5.2.3`, message too large) still count as transport failures.
  - `mailer.test.ts` (3 new cases) and this change log.
- Passing run: `npx vitest run src/services/__tests__/` -> `Tests 52 passed (52)`

### Checks
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0; `npx tsc --noEmit -p tsconfig.test.json` -> no errors
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` -> `Test Files 67 passed (67)`,
  `Tests 604 passed (604)`

### Deviations
- none

### Open for the owner
- none

## [2026-12-21T19:30:00+00:00] - fix(api): narrow recipient rejections and tidy mailer log fields

**Outcome sought:** the nits in `E05-send-or-throw/review-log.md` (E05 findings 1 to 3) and in the second
section of `E04-transport-health/review-log.md` (E04 fix-round findings 1 and 2).
**Sources:** both review logs; RFC 3463 (enhanced status codes, class 5, subject 1 "Addressing Status");
`apps/api/src/middleware/logger.ts`, line 49 (the `code` redact path).

### Red
- Tests in `apps/api/src/services/__tests__/mailer.test.ts`:
  - `counts a server-side failure on RCPT TO, such as a relay denial, as a transport failure` (E04 finding 2)
  - `logs the error code of a failed send under a key the log redaction keeps` (E05 finding 1)
  - `redacts an address quoted in the logged verification error` (E05 finding 2)
  - `logs every distinct recipient domain of an address list and skips malformed entries` (E05 finding 3;
    it passed at once, because the behaviour was already correct and only the test was missing)
- Failure seen: `Tests 3 failed | 16 passed (19)`

### Green
- Files changed: `apps/api/src/services/mailer.ts`:
  - `isRecipientAddressRejection()` flags only address-level rejections on `RCPT TO`: a 5xx reply whose
    enhanced status is `5.1.x`, or, without an enhanced status, 550, 551 or 553. Relay or authentication
    refusals (`5.7.x`) and 4xx failures now count as transport failures.
  - the failure log uses `errorCode` instead of `code`, which the logger redacts for one-time codes.
  - the `verifyConnection` log redacts addresses.
  - the `ensureReady()` comment now describes the stale-`up` behaviour.
  - `mailer.test.ts` has 4 new tests, and this change log is updated.
- Passing run: `npx vitest run src/services/__tests__/` -> `Tests 49 passed (49)`

### Checks
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0; `npx tsc --noEmit -p tsconfig.test.json` -> no errors
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` -> `Test Files 66 passed (66)`,
  `Tests 597 passed (597)`

### Deviations
- E04 fix-round finding 2: the rule is narrowed in the mailer, so the health tracker and E08 need no change.

### Open for the owner
- none

## [2026-12-21T18:50:00+00:00] - feat(api): add sendEmailOrThrow and keep recipients out of mailer logs

**Outcome sought:** `apps/api/src/services/email-delivery-error.ts` exports `EmailDeliveryError extends Error`,
carrying `attempts`, `smtpCode?` and `cause`. `MailerService.sendEmailOrThrow(options)` returns the
`EmailResult` when the send succeeds and throws `EmailDeliveryError` when it fails. `sendEmail` does not
change.
**Sources:** plan.md, section "2. Causes", item B; `specs/012-panel-phase-1/plan.md`, section 4.2
(E-MAILFAIL); implementation-script.md, "Decisions already made", items 2 and 6; owner decision of
2026-12-21: remove recipient addresses (and subjects) from the mailer logs, keeping the recipient domain
(E03 review finding 3).

### Red
- Test: `apps/api/src/services/__tests__/mailer.test.ts` - `MailerService.sendEmailOrThrow` (4 tests: resolves
  on success; throws with `attempts: 3` and the original error as `cause` after `ECONNRESET` retries; carries
  `smtpCode: 535` and keeps the recipient out of the message; `sendEmail` still resolves `{ success: false }`)
  and `MailerService logging` (2 tests: the recipient address and subject are not logged but the domain is;
  an address quoted in the SMTP error is redacted)
- Failure seen: `Error: Cannot find module '/src/services/email-delivery-error.js' imported from
  '.../src/services/__tests__/mailer.test.ts'`

### Green
- Files changed:
  - `apps/api/src/services/email-delivery-error.ts` (new: `EmailDeliveryError` and
    `EmailDeliveryErrorDetails`; the message is generic, for example "Email delivery failed after 3
    attempts" or "... after 1 attempt (SMTP 535)", and the transport error is the standard `cause`)
  - `apps/api/src/services/mailer.ts`:
    - new public `sendEmailOrThrow()`;
    - a private `deliver()` now holds the send path shared with `sendEmail()`, which keeps its signature and
      behaviour;
    - `SendAttemptOutcome` keeps the final transport error;
    - log entries replace `to` and `subject` with `recipientDomains`, add `code` and `responseCode` to the
      failure entry, and redact addresses in the logged error text.
  - `apps/api/src/services/__tests__/mailer.test.ts` (6 new tests), `tasks.md` (E05 ticked), this change log
- Passing run: `npx vitest run src/services/__tests__/` -> `Tests 45 passed (45)`

### Checks
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0; `npx tsc --noEmit -p tsconfig.test.json` -> no errors
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` -> `Test Files 66 passed (66)`,
  `Tests 593 passed (593)`

### Deviations
- **Log privacy (owner decision, 2026-12-21).** Outside the E05 task text: the mailer's log entries no
  longer contain the recipient address or the subject (subjects can contain customer names). They carry
  `recipientDomains` (for example `["gmail.com"]`) to keep delivery problems traceable, and the logged error
  text is redacted. The stored `email_log.reason` (the `EmailResult.error` returned to callers) is unchanged,
  so the submission pipeline's contract does not change; the E01 report redacts it when printing.
- `smtpCode` is the numeric SMTP reply code (for example `535`). The Nodemailer error code (for example
  `EAUTH`) stays available through `cause`.

### Open for the owner
- none
