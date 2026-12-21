# Change log: E05 sendEmailOrThrow and EmailDeliveryError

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
