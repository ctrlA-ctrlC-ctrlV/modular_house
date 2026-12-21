# Review log: E04 MailTransportHealth re-verifies

## 2026-12-21 - E04 (baseline: cb3bc37, reviewed: 7ada908)

E04 - PASS-WITH-NITS - cause A is fixed and proven by a regression test that fails on the old mailer; the open points are send-failure classification and what E08/E10 may publish

**Done when, line by line:**
- [x] `mail-transport-health.ts` exports `MailTransportHealth` with state `unknown | up | down`, `lastVerifiedAt`,
  `lastError`, `consecutiveFailures`, `lastSuccessAt` - `apps/api/src/services/mail-transport-health.ts:45`,
  `:153-157`, exposed through `snapshot()` at `:231`
- [x] `check()` reuses a fresh `up` result within the TTL, and verifies `down` or `unknown` at once - `:182-194`
  (`isVerificationFresh` at `:272`); tests "honours the TTL" (verifies at TTL-1 = 1 call, at TTL = 2) and
  "re-verifies at once when the state is down" pass
- [x] `recordSendResult(result)` - `:201-216`; called with the final outcome after retries in `mailer.ts:435-436`
- [x] `subscribe(listener)` notifies on state changes only, and a listener that throws is isolated -
  `:223`, `:311-338`; tests "notifies listeners on changes of state only" (3 changes over 5 checks) and
  "isolates a listener that throws" pass
- [x] `ensureReady()` and `ready` delegate and keep their signatures - `mailer.ts:294-303`
  (`Promise<boolean>`, `get ready(): boolean`)
- [x] Periodic check `start()`/`stop()`, `MAIL_VERIFY_INTERVAL_MS` default 300000, timer `unref()`ed -
  `mail-transport-health.ts:248-265`, `config/env.ts:155`; test asserts `timer.hasRef() === false`
- [x] `server.ts` starts it after `listen` and stops it in `shutDown` - `apps/api/src/server.ts:15`, `:36`.
  Importing `mailer` in `server.ts` does not change startup order: `app.js` already loads `mailer.ts`
  through `routes/admin/auth.ts`, `services/auth.ts` and `services/submissions.ts`. No test imports
  `server.ts`.
- [x] Regression test for cause A - "re-verifies after a failed boot verification and reports ready once the
  transport recovers" (`mail-transport-health.test.ts:141`). Revert check: with `mailer.ts` from `cb3bc37`
  and `mail-transport-health.ts` moved aside, the file fails with `Cannot find module
  '/src/services/mail-transport-health.js'`. With only the new module present and the old `mailer.ts`, the
  cause-A test fails with `AssertionError: expected false to be true` (and the send test with `TypeError:
  Cannot read properties of undefined (reading 'snapshot')`). Everything restored; `git status` clean.
- [x] `down` after a failed send - tests at `:155` (through `MailerService`) and `:220` pass
- [x] `SubmissionsService` compiles unchanged and its tests are green - `submissions.ts` is not in the diff;
  typecheck exit 0; full suite 576/576

**Correctness review:**
- Single-flight: `inFlight` is set only when null and cleared in `finally` of that same promise, so an old
  promise cannot clear a newer one. A send result that arrives during a verify is overwritten by the verify
  outcome, which is the fresher evidence.
- `check()` cannot reject: `verifyNow` catches every error from `verify`, listener errors are caught in
  `transitionTo`, and `toFailure` only narrows. The constructor's `void this.health.check()` therefore cannot
  produce an unhandled rejection (old code used `.catch(() => {})` for the same purpose).
- A hanging `verify` would block `ensureReady()`, as `verificationPromise` did before. The production
  transport sets connection, greeting and socket timeouts (`mailer.ts:141-143`), so this is bounded.
- No timer leak: `start()` is idempotent, `stop()` clears, and the timer is `unref()`ed.

**Recorded deviations, judged:**
- TTL setting under `config.mail` beside the interval: accepted. It answers E03 finding 2. tasks.md now tells
  E09 to reuse `config.mail.verifyIntervalMs`.
- `lastSuccessAt` = last successful send: accepted. It matches the E10 banner text. `lastVerifiedAt` covers
  verifications.
- A failed send counts as a failure and sets `down`: accepted for E04, because `ensureReady()` re-verifies at
  once and no email is skipped. See findings 1 and 2 for the alerting impact.
- Listeners hear changes only: matches the task text. The E08 gap is recorded in tasks.md (finding 4).
- The removal of E03's `DEFAULT_MAIL_VERIFY_TTL_MS` export and the public `verifyTtlMs` field: accepted. Both
  were added on this branch, never released, and had no consumers (grep finds none).

**Re-run by the reviewer:**
- `npx vitest run src/services/__tests__/mail-transport-health.test.ts src/services/__tests__/mailer.test.ts`
  -> 2 files, 17 passed
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0
- `npx tsc --noEmit -p tsconfig.test.json` (apps/api) -> exit 0
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` -> Test Files 66 passed (66), Tests 576 passed (576)

**Typing audit:** `any` found: none. The two grep hits are English words in comments ("Handle any uncaught
errors", a context line in `server.ts`; "after any retries" in `mailer.ts`). No `as` casts, `!`,
`@ts-ignore` or `@ts-expect-error` in the added lines. `unknown` uses: `toFailure(error: unknown)`
(`mail-transport-health.ts:130`) takes a thrown Nodemailer error, which is external input, and narrows
`code` and `responseCode` with `in` and `typeof` guards. Every member of the exported interfaces has JSDoc.
`MailTransportHealthOptions` has no optional members. `MailerDependencies.verifyTtlMs` has an updated
`@default`.

**Secrets audit:** credentials, recipient addresses or message bodies in logs, health output or alert
payloads: none. The grep hits are context lines in the two `.env.example` files (placeholder `@modular.house`
addresses, unchanged) and a test fixture `team@example.test` on a reserved TLD. The new log line (listener
failure) logs only the listener's error message. Finding 2 covers a latent risk.

**Diff audit:** `git diff --name-only cb3bc37 7ada908` lists 9 files. Each is named in the change log: yes
(`.env.example`, `apps/api/.env.example`, `config/env.ts`, `server.ts`, the new test, `mail-transport-health.ts`,
`mailer.ts`, `change-log.md`, `tasks.md`). Dependency or lockfile changes: none. `new MailerService(` in
non-test code is unchanged from the baseline: `mailer.ts` singleton, `routes/admin/auth.ts:314,399` and
`services/auth.ts:128` (E06 removes the last three). The commit message is one line with no body or trailer.

**Findings:**
1. `apps/api/src/services/mailer.ts:209-215`, `:436` - nit (needs action by E05/E08). `EmailResult` carries no
   `code` or `responseCode`, so `recordSendResult` never gets them. A send failure's `lastError` has only a
   message, and a recipient rejection (550/553, Nodemailer `EENVELOPE`, for example a typo in a customer's
   address in `sendCustomerConfirmation`) looks like a transport failure. It marks the transport `down`, which
   E08 would turn into a `degraded` alert. Fix asked for: pass the narrowed `code` and `responseCode` from
   `sendWithRetry` into the outcome given to `recordSendResult` (an additive internal type, so `EmailResult`
   stays unchanged), and have E08 (or `recordSendResult`) not count recipient-level rejections as transport
   failures.
2. `apps/api/src/services/mail-transport-health.ts:55-56`, `:208`, `:322` - nit. For send failures,
   `lastError.message` is the raw Nodemailer message, which can contain recipient addresses ("Recipient address
   rejected: <addr>"). `snapshot()` and every state-change payload carry it. E04 publishes nothing, but E08,
   E09 and E10 must publish only `state`, timestamps, counts and codes (decision 6). Fix asked for: add a
   tasks.md note for E08/E10, or leave `message` out of the change payload's snapshot.
3. `apps/api/src/services/mailer.ts:295` - nit (owner awareness). `ensureReady()` now verifies whenever an `up`
   result is older than the TTL, as tasks.md specifies for `check()`. plan.md section 3 mentions re-verifying
   only when `down`. The result: one transient verify failure after the TTL now makes `SubmissionsService` skip
   that email with `attempts: 0`, where before E04 a working boot meant every send was attempted with retries.
   tasks.md takes precedence, so this is not blocking. Consider treating a stale `up` as ready and refreshing in
   the background, or retrying a transient verify failure once.
4. `apps/api/src/services/mail-transport-health.ts:48`, `:311-316` - nit, deferred to E08. E08 must count
   consecutive failures and emit `down` "when a periodic check fails". Change-only notifications cannot report
   the 2nd and 3rd failures, and source `'check'` does not tell a periodic check from an on-demand one. The coder
   recorded the first gap in tasks.md. Fix asked for in E08: add an outcome subscription, and a `'periodic'`
   source or equivalent, as new members rather than changes to `subscribe`.
5. `apps/api/src/config/env.ts:154-155` - nit. Nothing checks that `MAIL_VERIFY_TTL_MS` and
   `MAIL_VERIFY_INTERVAL_MS` are positive. With `0` (or a negative value), `setInterval` runs about every 1 ms,
   and with a TTL of `0` each tick verifies, which goes against decision 7. Fix asked for: reject values `<= 0`
   (or clamp to a minimum) when reading the config.

## 2026-12-21 - E04 fix round (baseline: 2e5a931, reviewed: d4864bd)

E04 - PASS-WITH-NITS - findings 1, 2, 3 and 5 of the first review are fixed with tests that fail on the old code; the owner decisions on a stale `up` and on 5xx/4xx are implemented as recorded; two nits remain (a stale `ensureReady()` comment and a broad recipient-rejection rule)

**Done when, line by line (the fixes asked for):**
- [x] Finding 3 (owner decision 1): a stale `up` is reported as ready and re-verified in the background; `down`
  and `unknown` are verified at once and awaited - `mail-transport-health.ts:200-209` (`check()`), single-flight
  through `startVerification()` at `:298`. Test "treats a stale up as ready and re-verifies in the background"
  passes; on the old code it fails with `expected 'down' to be 'up'`.
- [x] Finding 1: the SMTP `code` and `responseCode` of a failed send reach the health tracker through an internal
  `SendAttemptOutcome`, and `EmailResult` is unchanged - `mailer.ts:441`, `:468` (at `d4864bd`). Tests "passes the
  SMTP codes of a failed send to the transport health" (fails on the old code: `expected { Object (message) } to
  match object { code: 'EAUTH', responseCode: 535 }`) and "returns only the EmailResult fields to the caller".
  A recipient rejection leaves the state unchanged - `mail-transport-health.ts:219`; tests in both files fail on the
  old code with `expected { state: 'down', ... }`.
- [x] Finding 2: the recorded error message is redacted on both paths - `mail-transport-health.ts:144`, `:230`;
  test "redacts email addresses from the recorded error message" fails on the old code with the raw address.
- [x] Finding 5: `getPositiveNumericEnvVar` rejects `<= 0` - `config/env.ts:120-126`, used at `:166-167`; the three
  `it.each` cases in `tests/unit/config/env.spec.ts` fail on the old code with `promise resolved ... instead of
  rejecting`.
- [x] Shared redaction helper - `apps/api/src/lib/redact-email-addresses.ts`. The pattern and the `[redacted]`
  marker are byte-identical to the ones removed from `email-outage-report.ts`, which now imports the helper
  (`:40`, used at `:306`); its tests are green in the full suite.
- [x] Finding 4 stays with E08, as recorded in tasks.md.

**Revert check:** with `mail-transport-health.ts`, `mailer.ts` and `config/env.ts` restored from `2e5a931`, all 8 new
E04 tests fail on values (3 health, 2 mailer, 3 env; messages quoted above), and the 9th ("returns only the
EmailResult fields") passes, as the change log says. Restored with `git checkout HEAD -- <paths>`; `git status` clean.

**Correctness review:**
- Stale-while-revalidate: `void this.startVerification()` cannot cause an unhandled rejection, because `verifyNow`
  catches every `verify` error and the `finally` callback only clears `inFlight`. A concurrent caller during the
  background refresh sees a stale `up` and joins the same `inFlight`, so there is still one verification at a time.
  If a send fails while the refresh runs, the state goes `down`, and the next `check()` joins the in-flight
  verification and awaits it, as it should.
- Periodic timer: with the defaults (interval 5 minutes > TTL 1 minute) every tick finds a stale `up` and starts a
  background verification. A failure moves the state to `down` and notifies listeners, so detection still works; the
  tick only stops awaiting the result, and the timer never used it. Once the state is `down`, the following
  `check()` (send or tick) verifies and waits, and `ensureReady()` returns `false` while the transport still fails,
  so `SubmissionsService` skips the send as before (cause-A fix kept).
- A successful send while `down` sets `up` with no fresh verification, so the next `check()` returns `up` and
  re-verifies in the background. This is consistent with owner decision 1.
- `RCPT TO` detection: Nodemailer 7.0.10 (`lib/smtp-connection/index.js:1671`, `:1685`) builds the per-recipient error
  and the "all recipients were rejected" error with `_formatError(..., 'EENVELOPE', str, 'RCPT TO')`, and
  `_formatError` sets `err.command` (`:826-828`). When only some recipients are rejected, Nodemailer sends anyway
  and no error is raised. The detection works, but see finding 2.
- Owner decision 3 (5xx not retried, every 4xx retried) is unchanged in this range.

**Re-run by the reviewer:**
- `npx vitest run src/services/__tests__/ tests/unit/config/env.spec.ts` (apps/api, at `7475c6f`) -> 4 files, 60 passed
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0
- `npx tsc --noEmit -p tsconfig.test.json` (apps/api) -> exit 0
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` (at `7475c6f`) -> Test Files 66 passed (66),
  Tests 593 passed (593)

**Typing audit:** `any` found: none. The two grep hits are the English word "any" in comments (a removed line in
`email-outage-report.ts` and "after any retries" in `mailer.ts`). No `as` casts, `!`, `@ts-ignore` or
`@ts-expect-error` in the added lines; the test adds `command` with `Object.assign`, not a cast. `unknown` uses:
none added; `readSmtpErrorFields(error: unknown)` and `toFailure(error: unknown)` (Nodemailer errors, external) now
narrow `command` with `in` and `typeof` too. New interface members (`MailSendOutcome.recipientRejected`,
`SmtpErrorFields.command`, every `SendAttemptOutcome` member) have JSDoc.

**Secrets audit:** credentials, recipient addresses or message bodies in logs, health output or alert payloads:
none added. The grep hits are doc-comment examples (`user@example.com`) and test fixtures on the reserved `.test`
TLD. This range makes `lastError.message` safer (redacted). The send logs in `mailer.ts` still carry `to` and
`subject` at `d4864bd`; E05 removes them.

**Diff audit:** `git diff --name-only 2e5a931 d4864bd` lists 10 files. Each is named in the change log: yes
(`config/env.ts`, `lib/redact-email-addresses.ts`, both service test files, `email-outage-report.ts`,
`mail-transport-health.ts`, `mailer.ts`, `tests/unit/config/env.spec.ts`, `change-log.md`, `tasks.md`). Dependency
or lockfile changes: none. The commit message is one line with no body or trailer.

**Findings:**
1. `apps/api/src/services/mailer.ts:311-313` (at `d4864bd`; `:347-349` at `7475c6f`) - nit. The `ensureReady()` JSDoc
   still says it "verifies again ... when the last successful verification is older than the TTL", which implies the
   call waits. After the owner decision it resolves `true` at once for a stale `up` and refreshes in the background.
   Fix asked for: reword the comment to match `MailTransportHealth.check()`.
2. `apps/api/src/services/mailer.ts:441` (at `d4864bd`), `mail-transport-health.ts:219` - nit. Every final failure
   whose command is `RCPT TO` is treated as a recipient problem. Some `RCPT TO` replies are transport or configuration
   faults: `554 5.7.1 Relay access denied`, `530 5.7.0 Authentication required`, and a 4xx such as `451 4.3.0` that
   is still failing after the retries. These never move the state to `down`, so a relay or auth misconfiguration that
   shows up only at `RCPT TO` would never raise an E08 alert. Fix asked for: set `recipientRejected` only for
   address-level rejections (5xx with an enhanced status of `5.1.x`, or reply codes 550/551/553 without `5.7.x`), or
   have E08 alert on repeated `RCPT TO` rejections across different sends. Record the choice in the change log.
