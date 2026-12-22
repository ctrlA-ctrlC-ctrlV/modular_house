# Review log: E03 Injectable transport for MailerService

## 2026-12-21 - E03 (baseline: 22ed846, reviewed: da693bd)

E03 - PASS-WITH-NITS - transport, clock and TTL are injectable with production defaults, the tests run
offline and fail on values when the change is reverted, and the suite is green; the recorded deviation
omits that 4xx replies are now retried unconditionally.

**Done when, line by line:**
- [x] The tests pass with no network access - `npx vitest run src/services/__tests__/mailer.test.ts` (in
  `apps/api`) -> `Tests 6 passed (6)`. `nodemailer` is replaced by `vi.mock` (`mailer.test.ts:31-39`), so the
  module-level `mailer` singleton cannot open a connection, and every `MailerService` under test receives a
  `FakeTransport` through `transportFactory` (`mailer.test.ts:108-110`).
- [x] Tests first cover the task text: from, to, subject and attachments reach the fake transport
  (`mailer.test.ts:117-140`); `ECONNRESET` is retried with 2000/4000 ms back-off and stops after 3 attempts
  (`mailer.test.ts:150-162`); `550` is not retried (`mailer.test.ts:164-177`). Extra cases for `535` (not
  retried) and `451` (retried) support the owner decision.
- [x] Revert check - with `apps/api/src/services/mailer.ts` restored from `22ed846`, all 6 tests fail on
  assertions, not on syntax or imports (for example `AssertionError: expected '<stub@test>' to be
  '<message-1@test>'`, `expected +0 to be 1`, `expected true to be false`). The file was restored with
  `git checkout -- apps/api/src/services/mailer.ts`; `git status --short` was empty afterwards.
- [x] The existing API suite is still green - `pnpm --filter @modular-house/api test:run --
  --no-file-parallelism` -> `Test Files 65 passed (65)`, `Tests 565 passed (565)` (local database on
  port 5434).
- [x] The defaults leave production behaviour unchanged, apart from the recorded retry deviation:
  - `createSmtpTransport()` (`mailer.ts:127-148`) passes the same options as the old constructor (host,
    port, secure, conditional auth, `pool: true`, `maxConnections: 5`, `maxMessages: 100`, the three
    timeout constants, `tls.rejectUnauthorized`).
  - `SYSTEM_MAIL_CLOCK` (`mailer.ts:118-121`) is `Date.now()` and a `setTimeout` sleep; durations, result
    timestamps (`new Date(this.clock.now())`) and the back-off (`getRetryDelay`, unchanged, 2000 ms then
    4000 ms) are equivalent to the old code.
  - `ensureReady(): Promise<boolean>` and `get ready(): boolean` are unchanged (not in the diff).
  - `sendEmail`, `sendInternalNotification` and `sendCustomerConfirmation` signatures are unchanged; only
    the JSDoc of `sendEmail` changed.
  - Callers compile unchanged: `new MailerService()` in `routes/admin/auth.ts:314,399` and
    `services/auth.ts:128`, and `mailer.send*` in `services/submissions.ts:606,735`; the API typecheck
    passes.
- [x] The owner decision (5xx not retried; 4xx and network errors retried) is implemented in
  `shouldRetry` (`mailer.ts:315-339`) and recorded in the change log (Deviations) and in the `tasks.md`
  note under E03. See finding 1 for an inaccuracy in that record.

**Re-run by the reviewer:**
- `npx vitest run src/services/__tests__/mailer.test.ts` (in `apps/api`) -> 6 passed (6)
- Same test with the baseline `mailer.ts` -> 6 failed (6), all on assertions; file restored, tree clean
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0
- `npx tsc --noEmit -p tsconfig.test.json` (in `apps/api`) -> exit 0, no errors in any file
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` -> 65 files, 565 tests passed

**Typing audit:** `any` found: none (`git diff 22ed846 da693bd | grep -nE "\bany\b|as unknown
as|@ts-(ignore|expect-error)"` returns no hits; no `as` casts or non-null `!` were added). The old
`error as { ... }` cast in `shouldRetry` is replaced by the `readSmtpErrorFields` type guard. `unknown`
uses: `readSmtpErrorFields(error: unknown)` and `shouldRetry(error: unknown)` (`mailer.ts:164`, `315`),
both for the thrown Nodemailer error, which is external input narrowed field by field. In the test,
`FakeTransport implements MailTransport` and `FakeClock implements MailClock` are test doubles typed
against the real interfaces; `Object.assign` in `smtpError` is not a cast. Every member of the exported
`MailTransportSendInfo`, `MailTransport`, `MailClock` and `MailerDependencies` interfaces has a JSDoc
line, and each optional member of `MailerDependencies` has an `@default`.

**Secrets audit:** credentials, recipient addresses or message bodies in logs, health output or alert
payloads: none added by E03. The secrets grep hits only `example.test` addresses in test fixtures
(`mailer.test.ts:123-124`, `135-136`, `156`, `171`, `185`, `199`). `config.mail.pass` appears only where
the transport is built (`mailer.ts:128`, `136`, `231`, `272`), as before; it is never logged.

**Diff audit:** `git diff --name-only 22ed846 da693bd` lists 4 files; each is named in the change log:
yes (`apps/api/src/services/mailer.ts`, `apps/api/src/services/__tests__/mailer.test.ts`,
`specs/014-info-page/email-delivery/tasks.md`, the E03 change log). Dependency or lockfile changes: none.

**Findings:**
1. `apps/api/src/services/mailer.ts:323` and `specs/014-info-page/email-delivery/tasks.md:53-54`,
   `E03-injectable-transport/change-log.md:42-47` - nit - an unrecorded production change. Before E03, a
   reply with a 4xx `responseCode` was retried only when its `code` was a network code or its response
   text contained `timeout`, `connection`, `network` or `temporarily`; there was no 4xx branch. Now every
   4xx is retried. For example, `451 4.3.0 Temporary local problem` used to fail after 1 attempt and now
   gets up to 3. The note and change log say 4xx replies "still are" retried, which is inaccurate. The
   change is in line with the owner decision, so the code stays as it is. Fix asked for: correct the E03
   note in `tasks.md` and the Deviations entry in the change log to say that 4xx replies are now always
   retried, where before they were retried only when the code or text matched.
2. `apps/api/src/services/mailer.ts:56` - nit - `DEFAULT_MAIL_VERIFY_TTL_MS = 60000` is a literal in the
   service. Under "Typing rules", configurable values come from `config`. It is unused until E04 and can
   be overridden by injection, so no change is needed in E03. Fix asked for: in E04, either read the TTL
   from `config.mail` alongside `MAIL_VERIFY_INTERVAL_MS`, or record why it stays a constant.
3. Observation, not an E03 finding: `sendWithRetry` logs `to: mailOptions.to` and `subject`
   (`mailer.ts:355`, `366`, `385`, `396`). This was already in the code before E03 and conflicts with
   "Decisions already made", item 6 (no recipient addresses in logs). No task in `tasks.md` currently
   removes it. Raise it with the owner, or cover it in E05 or a later mailer task.
