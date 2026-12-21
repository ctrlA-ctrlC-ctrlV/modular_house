# Review log: E05 sendEmailOrThrow and EmailDeliveryError

## 2026-12-21 - E05 (baseline: d4864bd, reviewed: 7475c6f)

E05 - PASS-WITH-NITS - `sendEmailOrThrow` and `EmailDeliveryError` meet the task and E-MAILFAIL's needs with the existing contracts unchanged; the owner's log-privacy decision is implemented; nits: the new `code` log field is always censored, and the verification log keeps the raw error

**Done when, line by line:**
- [x] `apps/api/src/services/email-delivery-error.ts` exports `EmailDeliveryError extends Error` with `attempts`,
  `smtpCode?` and `cause` - `:37-59`; `cause` uses the standard `Error` option (`super(..., { cause })` at `:50`).
  The message is "Email delivery failed after N attempt(s)" plus " (SMTP nnn)" when known, with no recipient,
  subject or transport text; the error sets `name = 'EmailDeliveryError'`.
- [x] `sendEmailOrThrow(options)` resolves the `EmailResult` on success and throws `EmailDeliveryError` on failure -
  `mailer.ts:509-520`. It passes `attempts` from `result.attempt`, `smtpCode` from the final `responseCode` and
  `cause` from the final transport error. Tests: "resolves the EmailResult when the send succeeds", "throws
  EmailDeliveryError with the attempt count once the retries run out" (`attempts: 3`, `cause` is the same error
  object), "carries the SMTP code of a permanent failure and keeps the recipient out of the message" (`attempts: 1`,
  `smtpCode: 535`).
- [x] `sendEmail` is unchanged - same signature, and it returns `(await this.deliver(options)).result` (`:496-498`).
  Test "leaves sendEmail resolving { success: false } for the same failure" passes, and E04's "returns only the
  EmailResult fields to the caller" is still green. `sendInternalNotification` and `sendCustomerConfirmation` have
  the same signatures and still delegate to `sendEmail` (`:563-590`).
- [x] Health is updated on both paths: `deliver()` (`:526-554`) calls `recordSendResult` once with the final
  outcome, and both public methods go through it.
- [x] Owner decision 2 (no recipient addresses or subjects in mailer logs; domain allowed): the three send-path log
  entries (`:420`, `:429`, `:453`) and the retry warning (`:466`) carry `recipientDomains` and no `to` or
  `subject`; the logged error is `redactEmailAddresses(errorMessage)` (`:450`). Tests "logs the recipient domain but
  never the address or the subject" and "redacts an address quoted in the logged SMTP error" pass. `EmailResult.error`
  (stored as `email_log.reason`) is still raw, as the change log records; that keeps the contract unchanged.
- [x] `toRecipientDomains` (`:201-212`), run by the reviewer on copied logic: `a@x.ie, "B" <b@y.com>` ->
  `["x.ie","y.com"]`; `"Doe, Jane" <j@X.ie>` -> `["x.ie"]`; `a@x.ie,b@X.IE` -> `["x.ie"]`; `"a@evil.com" <c@d.com>`
  -> `["d.com"]`; `not-an-address`, `a@`, `""`, `",,"` -> `[]`. It never throws and never returns a local part.
- [x] Owner decision 3 (5xx not retried, every 4xx retried): `shouldRetry` is untouched in this range; the 535 test
  ends after 1 attempt.

**Revert check:** with `mailer.ts` from `d4864bd` and `email-delivery-error.ts` moved aside, `mailer.test.ts` fails to
load with `Cannot find module '/src/services/email-delivery-error.js'`. With the error class back but the old
`mailer.ts`, 5 tests fail: the three `sendEmailOrThrow` tests with `TypeError: mailer.sendEmailOrThrow is not a
function`, and the two logging tests with `expected '[[{"to":"Customer.Name@Example.test",…' not to contain
'Customer.Name'` and the same for `someone@example.test`. The `sendEmail` regression test passes on both, as it
should. Restored the file and moved the module back; `git status` clean.

**Re-run by the reviewer:**
- `npx vitest run src/services/__tests__/ tests/unit/config/env.spec.ts` (apps/api) -> 4 files, 60 passed
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0
- `npx tsc --noEmit -p tsconfig.test.json` (apps/api) -> exit 0
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` -> Test Files 66 passed (66), Tests 593
  passed (593), as the change log says

**Typing audit:** `any` found: none. The single grep hit is the English word "any" in a comment ("with any address
redacted"). No `as` casts, `!`, `@ts-ignore` or `@ts-expect-error`. `unknown` uses:
`EmailDeliveryErrorDetails.cause` (the Nodemailer error, external input; it matches `Error.cause`, which is
`unknown`), `SendAttemptOutcome.error` (the same caught transport error, passed through without being read), and
`(thrown: unknown)` in two tests (a caught value, narrowed with `instanceof` before use). Every member of
`EmailDeliveryErrorDetails`, `SendLogContext` and the new `SendAttemptOutcome.error` has JSDoc, and so do the class
fields `attempts` and `smtpCode`.

**Secrets audit:** credentials, recipient addresses or message bodies in logs, health output or alert payloads:
none in the send path. The grep hits are test fixtures on the reserved `.test` TLD, the doc example
`a@x.ie, "B" <b@y.com>`, and the word "password" in comments about password resets. The `EmailDeliveryError` message
carries no address. One log line outside the send path still logs a raw error (finding 2).

**Diff audit:** `git diff --name-only d4864bd 7475c6f` lists 5 files. Each is named in the change log: yes
(`email-delivery-error.ts`, `mailer.ts`, `mailer.test.ts`, `tasks.md`, `change-log.md`). Dependency or lockfile
changes: none. `new MailerService(` is not touched (E06 removes the remaining non-singleton uses). The commit message
is one line with no body or trailer.

**Findings:**
1. `apps/api/src/services/mailer.ts:455` - nit. The new failure log field `code` is always written as
   `"code":"[Redacted]"`, because `'code'` is a top-level Pino redact path for OTP codes
   (`apps/api/src/middleware/logger.ts:49`). The reviewer's test run shows
   `"error":"EAUTH failure","code":"[Redacted]","responseCode":535`. The Nodemailer code (`EAUTH`, `ECONNRESET`) is
   therefore never logged. Fix asked for: log it under another key, for example `errorCode`.
2. `apps/api/src/services/mailer.ts:337-341` (`verifyConnection`, code from before E05) - nit. The verification
   failure log still writes the raw `error.message`. This is the one log entry in `mailer.ts` with unredacted error
   text. A verify failure seldom quotes an address, but some servers echo the login (`MAIL_USER`, an address) in an
   AUTH reply, and decision 6 rules out `MAIL_USER` in logs. Fix asked for: pass it through `redactEmailAddresses`
   like the send path.
3. `apps/api/src/services/__tests__/mailer.test.ts` - nit. The tests only cover a single address in
   `toRecipientDomains`. `config.mail.internalTo` can be a list. Fix asked for: a small test with
   `a@x.ie, "B" <b@y.com>` and a malformed entry, so the behaviour the reviewer checked by hand stays covered.

## 2026-12-21 - E05 nit fixes and E04 fix-round nits (baseline: 539b1f1, reviewed: cb67af0)

E05 fix round - PASS-WITH-NITS - all five earlier nits (E05 findings 1-3, E04 fix-round findings 1-2) are fixed and covered by tests that fail on values without the fix; two small nits remain in the new `RCPT TO` classifier

**Earlier findings, line by line:**
- [x] E05 finding 1 (`code` always censored) - the failure log writes `errorCode: code` (`mailer.ts:491`). Seen in the
  reviewer's run: `"error":"535 5.7.8 Error: authentication failed","errorCode":"EAUTH","responseCode":535`. The
  logger still lists `code` as a redact path (`middleware/logger.ts:49`), and `errorCode` is not on that list. Test
  "logs the error code of a failed send under a key the log redaction keeps".
- [x] E05 finding 2 (verify log raw) - `verifyConnection` logs `redactEmailAddresses(errorMessage)` (`mailer.ts:370`).
  Seen in the run: `"error":"535 authentication failed for [redacted]"`. Test "redacts an address quoted in the logged
  verification error".
- [x] E05 finding 3 (address list) - test "logs every distinct recipient domain of an address list and skips malformed
  entries" (`a@X.ie, "B" <b@y.com>, not-an-address, c@x.ie` -> `["x.ie","y.com"]`). It passes with the old code too,
  as the change log says; it is a coverage test.
- [x] E04 fix-round finding 1 (`ensureReady()` JSDoc) - `mailer.ts:378-383` now says a stale `up` resolves true at once
  and is re-verified in the background, which matches `MailTransportHealth.check()`.
- [x] E04 fix-round finding 2 (every `RCPT TO` failure ignored) - `isRecipientAddressRejection()` (`mailer.ts:214-226`)
  is used for `recipientRejected` (`:522`). Test "counts a server-side failure on RCPT TO, such as a relay denial, as
  a transport failure" (`554 5.7.1 Relay access denied` -> `down`, `consecutiveFailures: 1`). The existing
  `550 5.1.1` test still keeps the state `up`.

**Correctness review of `isRecipientAddressRejection`:**
- Nodemailer 7.0.10 (`lib/smtp-connection/index.js`): `_actionRCPT` (`:1658-1700`) builds both the per-recipient error
  and the final "all recipients were rejected" error with `_formatError(..., 'EENVELOPE', str, 'RCPT TO')`.
  `_formatError` (`:803-830`) sets `code = 'EENVELOPE'`, `response` = the raw server reply, `responseCode` = its
  leading digits and `command = 'RCPT TO'`. A multi-line reply is joined with `\n` (`_onData`, `:760`), so
  `550-5.1.1 ...\n550 5.1.1 ...` is possible; the pattern finds the first `5.1.1`, which is correct. The function
  reads exactly the fields Nodemailer sets.
- RFC 3463: class 5 subject 1 is "Addressing Status" (5.1.1 bad destination mailbox, 5.1.2 bad destination system,
  5.1.3 bad address syntax, 5.1.6 mailbox moved, 5.1.10 null MX). `\d{1,3}` accepts the multi-digit detail codes.
  `5.7.x` (security or policy: relay denied, authentication required) and every 4xx now count as transport failures,
  as the E04 finding asked. Without an enhanced code, 550/551/553 are treated as address rejections; a server that
  sends `550 Relaying denied` with no enhanced code is still ignored, an accepted limitation of the rule the E04
  reviewer proposed.
- Owner decision 3 (5xx not retried, every 4xx retried) is unchanged in this range.

**Revert check:** with `mailer.ts` from `539b1f1`, `npx vitest run src/services/__tests__/mailer.test.ts` -> 3 failed,
16 passed: the relay test with `expected { state: 'up', ... } to match object { state: 'down', ... }`, the
`errorCode` test with `expected false to be true`, and the verify-log test with `expected '[[{"error":"EAUTH",...' not
to contain 'sender@example.test'`. All fail on values. Restored with `git checkout HEAD -- <path>`; `git status`
clean.

**Re-run by the reviewer:** (at `4e016f7`, which contains this range)
- `npx vitest run src/services/__tests__/mailer.test.ts tests/integration/email-delivery-auth.test.ts` (apps/api) ->
  2 files, 23 passed
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0
- `npx tsc --noEmit -p tsconfig.test.json` (apps/api) -> exit 0
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` -> Test Files 67 passed (67), Tests 601 passed
  (601)
- `npx vitest run --coverage` (apps/api) -> exit 0, thresholds met

**Typing audit:** `any` found: none. The single grep hit is the English word "any" in a comment ("redacts any `code`
field"). No `as` casts, `!`, `@ts-ignore` or `@ts-expect-error`; the test adds `command` with `Object.assign`.
`unknown` uses: none added. The new constants are `SCREAMING_SNAKE_CASE` and documented.

**Secrets audit:** credentials, recipient addresses or message bodies in logs, health output or alert payloads:
none. The grep hits are test fixtures on the reserved `.test` TLD and the `a@x.ie, "B" <b@y.com>` doc example and
test input. This range removes the last unredacted error text from the mailer logs.

**Diff audit:** `git diff --name-only 539b1f1 cb67af0` lists 3 files. Each is named in the change log: yes
(`mailer.ts`, `mailer.test.ts`, `change-log.md`). Dependency or lockfile changes: none. The commit message is one
line with no body or trailer.

**Findings:**
1. `apps/api/src/services/mailer.ts:201` - nit. `ENHANCED_STATUS_PATTERN` is not anchored, so for a reply that has no
   enhanced code it can match a dotted triple elsewhere in the text (an IP address such as `5.1.20.4`, or a version
   such as `4.2.1`) and decide the result from it. RFC 2034 puts the enhanced code right after the reply code. Fix
   asked for: anchor it, for example `/^\d{3}[ -]([245])\.(\d{1,3})\.(\d{1,3})\b/`, with a test for a reply without
   an enhanced code that quotes an IP address.
2. `apps/api/src/services/mailer.ts:214-226` - nit. Mailbox-status rejections on `RCPT TO` (`550 5.2.1` mailbox
   disabled, `552 5.2.2` mailbox full) are about one recipient, not the transport, but now count as transport
   failures and move the state to `down` until the next verification. E08's threshold of 3 consecutive failures
   keeps this from alerting on a single customer, so the impact is small. Fix asked for: either also accept `5.2.1`
   and `5.2.2`, or record in the change log that mailbox-status rejections are counted on purpose.
