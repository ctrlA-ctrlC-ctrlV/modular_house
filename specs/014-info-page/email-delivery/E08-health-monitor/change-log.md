# Change log: E08 EmailHealthMonitor

## [2026-12-22T14:05:00+00:00] - review nits, committed with E09 (`feat(api): post email health alerts to a webhook with an ntfy formatter`)

**Outcome sought:** address findings 1 to 5 of `review-log.md` (PASS-WITH-NITS).
**Sources:** `E08-health-monitor/review-log.md`.

### Changes
- Finding 1 (`config.alerts.verifyIntervalMs`): kept, because E09's task text lists it under `config.alerts`, but
  `MAIL_VERIFY_INTERVAL_MS` is now read once (`MAIL_VERIFY_INTERVAL_MS` constant in `env.ts`) and shared by
  `mail.verifyIntervalMs` and `alerts.verifyIntervalMs`, so there is no second copy that could disagree.
- Finding 2 (periodic mark leaking through re-entrancy): `MailTransportHealth` now keeps a `VerificationMark`
  (`periodic`, `recorded`) per verification instead of one shared flag. The verification reads its own mark and
  closes it before recording; a periodic join after that has no effect. The comment is corrected.
- Finding 3 (join path untested): two tests in the "MailTransportHealth.observe" block:
  - "marks a verification that a periodic tick joins while it runs" (deferred verification, one outcome with
    `periodic: true`);
  - "does not carry a periodic request made during notification over to the next verification". It fails on the
    reviewed code (`1 failed | 19 passed`) and passes on the fix.
- Finding 4 (`deliver()` could reject): the channel-failure log is wrapped in its own `try/catch`, so `deliver()`
  and `flush()` cannot reject. New test "settles every delivery even when the failure log itself throws".
- Finding 5 (shutdown order): `server.ts` now detaches the monitor inside the `server.close` callback, after the
  draining requests have finished, and before `flush()` and the database disconnect.

### Checks
- `npx vitest run src/services/email-health src/services/__tests__/mail-transport-health.test.ts` -> `Tests 52
  passed (52)` (with E09's tests)
- lint, typecheck and the test typecheck -> exit 0; `npx vitest run` (apps/api) -> `Test Files 70 passed (70)`,
  `Tests 642 passed (642)`

### Deviations
- The fixes share E09's commit, because `env.ts` changes for both tasks.
- The reviewer's note that a flapping transport can produce `down`/`recovered` pairs more often than once per
  cooldown is left as accepted behaviour (a new outage after a recovery is reported at once).

## [2026-12-22T12:30:00+00:00] - feat(api): raise email health alerts from the mail transport outcomes

**Outcome sought:** `email-health-monitor.ts` exports `EmailHealthMonitor`, which takes its channels, a threshold
(`EMAIL_ALERT_FAILURE_THRESHOLD`, default 3) and a cooldown (`EMAIL_ALERT_COOLDOWN_MS`, default 3600000). It
subscribes to `MailTransportHealth`, emits `degraded` on the first failure, `down` once the threshold is reached or
a periodic check fails, repeats `down` no more often than once per cooldown, emits `recovered` on the first success
after `down`, and logs a channel that throws without stopping the other channels or the send. It is wired up in
`server.ts` with the configured channels.
**Sources:** plan.md, section "4. Alerting"; tasks.md, E04 note ("listeners hear state changes only, so E08 must
also follow send outcomes"); implementation-script.md, "Decisions already made", items 1, 2 and 7; "Rules"
(change an existing service only by adding a new method, with a regression test).

### Red
- Tests:
  - `apps/api/src/services/email-health/__tests__/email-health-monitor.test.ts` (new, 11 tests)
  - `apps/api/src/services/__tests__/mail-transport-health.test.ts`, new block "MailTransportHealth.observe"
    (4 tests)
- Failures seen:
  - monitor: `TypeError: __vite_ssr_import_2__.EmailHealthMonitor is not a constructor` (11 of 11)
  - observe: 4 of 4 failed in the full-suite run (`× reports every verification and send outcome, not only
    changes of state`, and the other three), because `MailTransportHealth` had no `observe()`

### Green
- Files changed:
  - `apps/api/src/services/mail-transport-health.ts`: new `observe()` method and `MailTransportOutcome` /
    `MailTransportOutcomeListener` types (every recorded outcome, marked `periodic` when the timer started or
    joined the verification); new public `runPeriodicCheck()`, which the timer now calls; `check()`,
    `subscribe()`, `recordSendResult()` and `snapshot()` keep their signatures and behaviour.
  - `apps/api/src/services/email-health/email-health-monitor.ts` (new: `EmailHealthMonitor`,
    `EmailHealthMonitorOptions`, `EmailHealthOutcomeSource`, `EmailHealthMonitorClock`)
  - `apps/api/src/services/email-health/configured-channels.ts` (new: `createConfiguredAlertChannels()`, the single
    place where destinations are registered; returns the log channel for now)
  - `apps/api/src/services/email-health/index.ts` (exports the monitor and the channel factory)
  - `apps/api/src/config/env.ts`: `config.alerts` with `failureThreshold` (`EMAIL_ALERT_FAILURE_THRESHOLD`, 3),
    `cooldownMs` (`EMAIL_ALERT_COOLDOWN_MS`, 3600000) and `verifyIntervalMs` (read from
    `MAIL_VERIFY_INTERVAL_MS`, as the E04 note asks)
  - `apps/api/src/server.ts`: builds the monitor with the configured channels, attaches it to `mailer.health`
    before the periodic check starts, detaches it on shutdown and flushes pending alerts before the database
    disconnects
  - the two test files above; `specs/014-info-page/email-delivery/tasks.md` (E08 ticked)
- Passing run: `npx vitest run src/services/email-health src/services/__tests__/mail-transport-health.test.ts` ->
  `Tests 38 passed (38)`

### Checks
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0; `npx tsc --noEmit -p tsconfig.test.json` -> no errors
- `npx vitest run` (in `apps/api`; file parallelism is off in `vitest.config.ts`) -> `Test Files 69 passed (69)`,
  `Tests 628 passed (628)`

### Deviations
- The monitor follows `MailTransportHealth.observe()` (new) instead of `subscribe()`: `subscribe()` reports changes
  of state only, so it cannot count repeated failures (E04 note). `observe()` is an added method; the existing
  contract is unchanged and covered by the existing tests plus 4 new ones.
- "A periodic check fails" is detected through `periodic: true` on the outcome. The timer now calls the new
  public `runPeriodicCheck()`, which shares `check()`'s TTL rules; a periodic tick that joins a verification
  already in progress marks it periodic.
- The threshold counts `snapshot.consecutiveFailures`, which includes failed verifications as well as failed sends
  (the plan says "N failed sends in a row"). A failed verification is at least as strong a signal as a failed send.
- A success after `degraded` (without `down`) raises no event, as the task specifies `recovered` only after `down`.
- `config.alerts` (`failureThreshold`, `cooldownMs`, `verifyIntervalMs`) is added here because the monitor's
  defaults need it; E09 adds `webhookUrl` and documents the variables in the `.env.example` files.
- `createConfiguredAlertChannels()` is added as the one registration point for channels, so E09 and E10 add their
  channels there without changing `server.ts` or the monitor.
- `flush()` (await pending deliveries) is added for tests and for shutdown.

- This commit also carries the E07 review nit fixes (see `E07-alert-channel-contract/change-log.md`), and adds
  `EmailHealthChannelFailureLogFields` so the monitor's own log entry is a named interface too.

### Open for the owner
- none
