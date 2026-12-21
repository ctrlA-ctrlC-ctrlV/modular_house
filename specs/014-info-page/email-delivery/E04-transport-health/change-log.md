# Change log: E04 MailTransportHealth re-verifies

## [2026-12-21T17:20:00+00:00] - fix(api): re-verify the smtp transport after a failed check

**Outcome sought:** `apps/api/src/services/mail-transport-health.ts` exports `MailTransportHealth`. It holds the
state (`unknown`, `up` or `down`), `lastVerifiedAt`, `lastError`, `consecutiveFailures` and `lastSuccessAt`, and
has `check()` (verifies only when the cached result is older than the TTL, or right away when the state is
`down`), `recordSendResult(result)` and `subscribe(listener)`. `MailerService.ensureReady()` and `ready`
delegate to it. A periodic check (`MAIL_VERIFY_INTERVAL_MS`, default 300000) is started with `start()` and
stopped with `stop()`; `server.ts` calls `start()`, stops it on shutdown, and the timer is `unref()`ed.
**Sources:** plan.md, section "2. Causes", item A, and section "3. Fix"; implementation-script.md, "Decisions
already made", items 2 and 7, and "Typing rules"; E03 review finding 2 (TTL from `config`).

### Red
- Test: `apps/api/src/services/__tests__/mail-transport-health.test.ts` (11 tests, including the cause-A
  regression `re-verifies after a failed boot verification and reports ready once the transport recovers`)
- Failure seen: `Error: Cannot find module '/src/services/mail-transport-health.js' imported from
  '.../src/services/__tests__/mail-transport-health.test.ts'`

### Green
- Files changed:
  - `apps/api/src/services/mail-transport-health.ts` (new: state, TTL-honouring single-flight `check()`,
    `recordSendResult()`, `subscribe()` with change-only, isolated notifications, `snapshot()`, `start()` and
    `stop()` on an `unref()`ed timer)
  - `apps/api/src/services/mailer.ts`:
    - `isReady` and `verificationPromise` are replaced by `readonly health: MailTransportHealth`;
    - the boot verification runs through `health.check()`;
    - `ensureReady()` and `ready` delegate to `health`, with the same signatures;
    - `sendEmail` reports each final outcome to `health.recordSendResult()`;
    - the TTL default now comes from `config.mail.verifyTtlMs`, and the `DEFAULT_MAIL_VERIFY_TTL_MS` literal
      and the public `verifyTtlMs` field added in E03 are removed.
  - `apps/api/src/config/env.ts` (`config.mail.verifyTtlMs` from `MAIL_VERIFY_TTL_MS`, default 60000;
    `config.mail.verifyIntervalMs` from `MAIL_VERIFY_INTERVAL_MS`, default 300000)
  - `apps/api/src/server.ts` (`mailer.health.start()` after `listen`; `mailer.health.stop()` in `shutDown`)
  - `.env.example`, `apps/api/.env.example` (the two optional settings documented)
  - `apps/api/src/services/__tests__/mail-transport-health.test.ts` (new), `tasks.md` (E04 ticked), this log
- Passing run: `npx vitest run src/services/__tests__/mail-transport-health.test.ts
  src/services/__tests__/mailer.test.ts` -> `Tests 17 passed (17)`

### Checks
- `pnpm --filter @modular-house/api lint` -> exit 0 (after replacing `NodeJS.Timeout`, which `no-undef`
  rejects, with `ReturnType<typeof setInterval>`)
- `pnpm --filter @modular-house/api typecheck` -> exit 0; `npx tsc --noEmit -p tsconfig.test.json` -> no errors
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` -> `Test Files 66 passed (66)`,
  `Tests 576 passed (576)` (run before the type-only `NodeJS.Timeout` rename; the E04 tests re-run green
  after it)
- `apps/api/src/services/submissions.ts` is not in the diff, so `SubmissionsService` compiles without change.

### Deviations
- **TTL default from `config`.** E03 review finding 2: `MAIL_VERIFY_TTL_MS` (default 60000) is added beside
  `MAIL_VERIFY_INTERVAL_MS`. Both live under `config.mail`, because they configure the mail transport.
  E09 lists `verifyIntervalMs` under `config.alerts`; E09 should use `config.mail.verifyIntervalMs` instead
  of adding a second setting.
- **`lastSuccessAt` is the last successful send**, not the last successful verification, because the E10
  banner reads "Last successful send". `lastVerifiedAt` is the last verification attempt, successful or not.
- **A failed send counts as a failure** (state `down`, `consecutiveFailures` + 1), including permanent
  rejections such as `550`. The next `check()` then verifies at once and restores `up` if the transport
  works, so a single rejected recipient cannot hold the state down.
- **Listeners hear about state changes only**, as the task requires. E08 needs to count consecutive send
  failures for its threshold; it can read `snapshot().consecutiveFailures`, but it will not be called on a
  second failure while already `down`. E08 should therefore subscribe to send outcomes as well (the plan
  says the monitor "follows mailer results and transport state").
- Additional tests beyond the four required: shared in-flight verification, listener isolation and
  unsubscribe, success after a failed send, and the periodic timer being `unref()`ed and stopped.
- The periodic check calls `check()`, so it also honours the TTL (implementation-script.md, "Decisions
  already made", item 7). With the defaults (interval 5 minutes, TTL 1 minute) every periodic tick verifies.

### Open for the owner
- none
