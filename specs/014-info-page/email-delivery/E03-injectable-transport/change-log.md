# Change log: E03 Injectable transport for MailerService

## [2026-12-21T16:40:00+00:00] - docs(email-delivery): record the e03 4xx retry change

**Outcome sought:** review finding 1 (nit) in `review-log.md`: the 4xx part of the retry change was not
recorded accurately.
**Sources:** `E03-injectable-transport/review-log.md`, findings 1 to 3.

### Red
- Not applicable (records only).

### Green
- Files changed: this change log (the Deviations entry below now states that every 4xx is retried) and
  `tasks.md` (the E03 note says the same).

### Checks
- none (no code changed)

### Deviations
- Finding 2 (the verify TTL is a literal, not a `config` value) is carried into E04, which adds the mail
  verification settings to `config`.

### Open for the owner
- Finding 3: `sendWithRetry` logs the recipient (`to`) and subject. This predates E03, but it conflicts with
  "Decisions already made", item 6, and no task removes it.

## [2026-12-21T16:00:00+00:00] - feat(api): make the mailer transport and clock injectable

**Outcome sought:** the `MailerService` constructor takes an optional `MailerDependencies` object
(`transportFactory`, `clock`, `verifyTtlMs`). The defaults leave production behaviour unchanged. Tests can then
use a fake transport instead of a real SMTP server.
**Sources:** plan.md, section "3. Fix"; implementation-script.md, "Decisions already made", items 2 and 5,
and "Typing rules"; `apps/api/src/services/mailer.ts` (constructor, `shouldRetry`, `sendWithRetry`); owner
decision of 2026-12-21 on 5xx retries (see Deviations).

### Red
- Test: `apps/api/src/services/__tests__/mailer.test.ts` - all 6 tests (from, to, subject and attachments
  reach the fake transport; readiness verifies the injected transport; `ECONNRESET` retried with back-off and
  stopped after 3 attempts; `550` not retried; `535` not retried; `451` retried)
- Failure seen: `AssertionError: expected '<stub@test>' to be '<message-1@test>' // Object.is equality`
  (the constructor ignored the injected transport; 6 failed)

### Green
- Files changed:
  - `apps/api/src/services/mailer.ts`:
    - added a documentation header;
    - added the `MailTransport`, `MailTransportSendInfo`, `MailClock` and `MailerDependencies` interfaces;
    - added `SYSTEM_MAIL_CLOCK`, `createSmtpTransport()` (the unchanged pooled SMTP settings, moved out of
      the constructor) and `DEFAULT_MAIL_VERIFY_TTL_MS`;
    - the constructor takes optional dependencies; durations, timestamps and back-off use the clock;
    - `shouldRetry` narrows the Nodemailer error with a type guard instead of an `as` cast, and no longer
      retries 5xx.
  - `apps/api/src/services/__tests__/mailer.test.ts` (new: 6 tests with a typed fake transport and fake
    clock; `nodemailer` is stubbed so the module singleton opens no connection)
  - `specs/014-info-page/email-delivery/tasks.md` (E03 ticked, with a note), this change log
- Passing run: `npx vitest run src/services/__tests__/mailer.test.ts` -> `Tests 6 passed (6)`

### Checks
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0
- `npx tsc --noEmit -p tsconfig.test.json` (in `apps/api`) -> no errors in the changed files
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` -> `Test Files 65 passed (65)`,
  `Tests 565 passed (565)` (local database on port 5434)

### Deviations
- **5xx replies are no longer retried (owner decision, 2026-12-21).** The task's test requires that a `550`
  is not retried, but the existing `shouldRetry` retried every 5xx, which contradicts "the defaults leave
  production behaviour unchanged". The owner chose to follow SMTP reply classes: 4xx and network errors are
  retried; 5xx (for example `550` and `535`) fail at once. Production behaviour therefore changes in two
  ways: permanent rejections fail after 1 attempt instead of 3, about 6 seconds sooner; and every 4xx reply
  is now retried, where before a 4xx was retried only when its error code was a network code or its text
  contained "timeout", "connection", "network" or "temporarily" (for example, `451 Temporary local problem`
  used to fail after 1 attempt and now gets up to 3). `535` and `451`
  regression tests were added alongside the required `550` case.
- `MailClock` has a `sleep` member as well as `now`, so the retry back-off can be injected and tests do not
  wait 6 seconds. This sits within the task's `clock` dependency.
- `verifyTtlMs` is stored on the service as a public read-only value. It is not used until E04
  (`MailTransportHealth`); a private, unread field would fail `noUnusedLocals`.

### Open for the owner
- none
