# Review log: E08 EmailHealthMonitor

## 2026-12-22 - E08 (baseline: 2dee586, reviewed: 9bab5a7)

E08 - PASS-WITH-NITS - the monitor works as the task asks: threshold, `down` on a failed periodic check, cooldown, `recovered` only after `down`, and channel isolation. It is wired in `server.ts` with the configured channels. `MailTransportHealth` gains only two new methods (`observe()`, `runPeriodicCheck()`), and its existing contract is unchanged. The new tests fail when the sources are removed. All four E07 nits are resolved. The nits for this task are: an unused duplicate config value, a periodic mark that can leak through re-entrancy (and an inaccurate comment about it), a join path no test covers, a `flush()` "never rejects" claim that does not hold for a throwing logger, and the shutdown order of `detach`.

**Done when, line by line:**
- [x] `email-health-monitor.ts` exports `EmailHealthMonitor`. It takes channels, a threshold (`EMAIL_ALERT_FAILURE_THRESHOLD`, default 3) and a cooldown (`EMAIL_ALERT_COOLDOWN_MS`, default 3600000). Evidence:
  - `apps/api/src/services/email-health/email-health-monitor.ts:85-108` (options interface with JSDoc and `@default`), `:168-174` (defaults from `config.alerts`);
  - `apps/api/src/config/env.ts:189-190` (`getPositiveNumericEnvVar('EMAIL_ALERT_FAILURE_THRESHOLD', 3)`, `('EMAIL_ALERT_COOLDOWN_MS', 3600000)`);
  - test "uses a threshold of 3 and a cooldown of one hour by default" passes.
- [x] It subscribes to `MailTransportHealth`. It uses the new `observe()` (every outcome), not `subscribe()` (changes of state only), as the E04 note requires. Evidence: `email-health-monitor.ts:181-183`, `mail-transport-health.ts` `observe()` / `reportOutcome()`.
- [x] `degraded` on the first failure. Evidence: `email-health-monitor.ts:210-213`; test "raises degraded on the first failure and down when the threshold is reached" (`email-health-monitor.test.ts:135-151`).
- [x] `down` once the threshold is reached, or when a periodic check fails. Evidence:
  - `email-health-monitor.ts:217-219`;
  - threshold test (`:135-151`: no `down` at 1 or 2 failures, `down` at 3 with `consecutiveFailures: 3`);
  - "raises down at once when a periodic check fails" (`:153-171`);
  - the timer path is marked periodic (`mail-transport-health.test.ts`, "marks the outcome of a verification started by the periodic timer", with fake timers).
- [x] `down` repeats no more often than once per cooldown. Evidence:
  - `email-health-monitor.ts:224-230`;
  - test `:173-191`: no second `down` at `COOLDOWN_MS - 1`, exactly one more at `COOLDOWN_MS`, and two failures after the cooldown give one `down`, not two;
  - mutation `>=` -> `>` makes 2 tests fail.
- [x] `recovered` on the first success after `down`, and only after `down`. Evidence:
  - `email-health-monitor.ts:201-207`;
  - tests `:193-210` (one `recovered` for two successes), `:212-222` (a success after `degraded` alone raises nothing), `:224-237` (after recovery, the next outage alerts at once).
- [x] A channel that throws is logged and never stops the other channels or the send. Evidence:
  - `email-health-monitor.ts:254-272`: the `await` is inside the `try`, so both a synchronous throw and a rejection are caught, and the logged fields are `EmailHealthChannelFailureLogFields`;
  - outcomes reach the monitor through `reportOutcome()`, which wraps every observer in `try/catch` (`mail-transport-health.ts`);
  - tests `:239-255` (a `throw` channel and a `reject` channel are both logged, and the recording channel still receives the event), `:257-261` (the sender does not throw);
  - `mail-transport-health.test.ts` "isolates an observer that throws".
- [x] Wired in `server.ts` with the configured channels. Evidence:
  - `apps/api/src/server.ts:18-19`: the monitor is built from `createConfiguredAlertChannels()` and attached before `mailer.health.start()` at `:23`;
  - shutdown at `:45-57`: stop timer -> detach -> `server.close` -> `flush()` -> `prisma.$disconnect()`;
  - `configured-channels.ts:33-36` returns `[new LogAlertChannel()]`. No channel uses `MailerService` (Decision 1).
- [x] Tests first: `email-health-monitor.test.ts` uses a fake clock and fake channels, and covers the threshold, the cooldown (none inside, one after), recovery, and one channel that throws while another still receives the event. Evidence: 11 tests, listed above.
- [x] The tests pass: `npx vitest run src/services/email-health src/services/__tests__/mail-transport-health.test.ts` -> `Test Files 3 passed (3)`, `Tests 38 passed (38)`.
- [x] Existing `MailTransportHealth` contract unchanged (Rules: an existing service changes only by a new method, with a regression test):
  - `check()` now delegates to `checkWith(false)`, whose body is the old `check()` body, with the flag passed through;
  - `recordSendResult()` only passes `periodic: false`;
  - `subscribe()` and `snapshot()` are untouched;
  - `start()` and `stop()` keep their signatures and the `unref()`. The timer calls `runPeriodicCheck()`, which has the same TTL rules as `check()`;
  - `verifyNow()` records the same `lastVerifiedAt` / `lastVerifySuccessMs` / state as before;
  - state listeners still run before observers;
  - all pre-existing E04 tests in `mail-transport-health.test.ts` pass, plus 4 new `observe` regression tests.
- [x] `config.alerts` defaults match the task: threshold 3, cooldown 3600000 (`env.ts:189-190`).
- [x] Red confirmed by the reviewer: I restored `mail-transport-health.ts`, `email-health/index.ts`, `env.ts` and `server.ts` from 2dee586 and deleted `email-health-monitor.ts` and `configured-channels.ts`. The run then gave `Failed Tests 15`: all 11 monitor tests ("EmailHealthMonitor is not a constructor" path) and all 4 `observe` tests (`TypeError: health.observe is not a function`). After `git checkout 9bab5a7 -- apps`, they pass again.
- [x] Mutations:
  - cooldown `>=` -> `>`: 2 tests fail;
  - periodic-check clause replaced by `false`: 3 tests fail;
  - periodic mark set only when starting (not when joining a verification in progress): 0 tests fail, so this path is not covered. See finding 3.

**Re-run by the reviewer:**
- `npx vitest run src/services/email-health src/services/__tests__/mail-transport-health.test.ts` (apps/api) -> 3 files, 38 tests passed.
- `pnpm --filter @modular-house/api lint` -> exit 0.
- `pnpm --filter @modular-house/api typecheck` -> exit 0.
- `npx tsc --noEmit -p tsconfig.test.json` (apps/api) -> exit 0.
- `npx vitest run` (apps/api, `.env.test` on localhost:5434) -> `Test Files 69 passed (69)`, `Tests 628 passed (628)`.
- Revert to the baseline sources -> 15 tests red. Restored, and `git status` is clean.

**Typing audit:** `any` found: none. The one grep hit is the word "any" in prose (`mail-transport-health.ts`, the JSDoc on `runPeriodicCheck`, "if any"). There are no `as unknown as`, `@ts-ignore`, `@ts-expect-error`, `as` casts or non-null `!` in the diff.

`unknown` uses:
- `mail-transport-health.ts` `verifyNow()`: `let error: unknown = null` holds the error thrown by the injected Nodemailer `verify()`. That is external input, and it is narrowed by the existing `toFailure()`. Allowed.
- `server.ts:52`: `catch((error: unknown) => ...)` (pre-existing line, re-indented).

The `EmailHealthLogger` parameters are now `object` (not `unknown`), with a comment that they mirror Pino's signature.

**Secrets audit:** credentials, recipient addresses or message bodies in logs, health output or alert payloads: none.
- The secrets grep on `git diff 2dee586 9bab5a7` has one hit: `email-health-monitor.test.ts:127`, the test fixture `'auth failed for x@example.test'`. The test asserts that this string does not appear in the emitted events (`:263-272`).
- `toErrorSummary()` (`email-health-monitor.ts:133-145`) copies `code` and `responseCode` only, and drops the message.
- The channel-failure log entry carries the channel name, the event type and the channel's own error message, with no event payload.
- `MailTransportOutcome` carries the snapshot, whose `lastError.message` is already address-redacted by E04. The monitor does not forward it.

**Diff audit:** `git diff --name-only 2dee586 9bab5a7` lists 13 files; each is named in the change log: yes. The E08 change log names 10 of them directly. `log-alert-channel.ts`, `log-alert-channel.test.ts` and `E07-alert-channel-contract/change-log.md` are the E07 nit fixes, which the E08 log refers to and the E07 change-log entry describes. Dependency or lockfile changes: none. `new MailerService(` appears in source only at `apps/api/src/services/mailer.ts:653`. The other hits are pre-existing test files, plus the E06 grep test, which scans source only.

**E07 review findings (carried in this commit):**
1. Resolved. `log-alert-channel.ts:56-70` exports `EmailHealthLogFields`, with JSDoc on every member, and `fields` is typed with it at `:100`. `EmailHealthLogger` takes `object`, with the Pino-mirroring comment at `:43-48`. The test double follows it.
2. Resolved. Class JSDoc at `:79-83`, a comment on `name` at `:85`, and `@default logger` on the constructor parameter at `:88-92`.
3. Resolved. `:94-98` now reads "Rejects only if the injected logger throws; the monitor isolates such a rejection". This is borne out by `email-health-monitor.ts:257-260`.
4. Resolved. Inline comments on the ISO 8601 serialisation (`:103-104`), the field-by-field copy (`:108-109`) and the level lookup (`:116-118`).

**Deviations judged:**
1. `observe()` and `runPeriodicCheck()` added to `MailTransportHealth`: accepted. They are new methods with regression tests, existing behaviour is unchanged, and the E04 note anticipated them.
2. The threshold counts failed verifications as well as sends: accepted. A failed verification is at least as strong a signal, and the deviation is recorded in the `tasks.md` note.
3. A success after `degraded` raises nothing: accepted. This matches "recovered on the first success after down".
4. The cooldown resets on recovery: accepted. A new outage after a `recovered` is not a "repeat", and suppressing it would leave receivers believing mail works. A flapping transport can therefore produce `down`/`recovered` pairs more often than once per cooldown. Worth noting for the owner, but not a defect against the task text.
5. `createConfiguredAlertChannels()` and `flush()` added: accepted. They are the single registration point (Open-Closed for E09 and E10) and support shutdown and tests.

**Findings:**
1. `apps/api/src/config/env.ts:60-65` and `:191-193` - nit - `config.alerts.verifyIntervalMs` is read nowhere (`grep` finds no consumer). It re-reads `MAIL_VERIFY_INTERVAL_MS`, which duplicates `config.mail.verifyIntervalMs`. The E04 note asks later tasks to reuse `config.mail.verifyIntervalMs`, not to add a second copy, and the change log misreads it. Fix asked: remove `verifyIntervalMs` from `AlertsConfig` and `config.alerts`. Any later consumer reads `config.mail.verifyIntervalMs`.
2. `apps/api/src/services/mail-transport-health.ts:362-365` and `:392-396` - nit - `inFlightPeriodic` is one shared flag, reset in `verifyNow()` before the outcome is recorded, while `inFlight` is cleared only later in `.finally()`. A listener or observer that calls `runPeriodicCheck()` synchronously during notification therefore joins the settled verification, sets the flag to `true`, and leaves it set. The next, unrelated on-demand verification is then reported as `periodic: true`, and its failure raises `down` at once. A timer tick cannot hit this window, because it is a macrotask, so the issue is re-entrancy only. The comment at `:393-394` is also inaccurate: a check requested during notification joins the verification in progress rather than starting a new, unmarked one. Fix asked: keep the periodic mark with the in-flight verification, for example a private `{ promise, periodic }` record that `verifyNow()` reads, or ignore marks once the outcome is recorded. Then correct the comment.
3. `apps/api/src/services/__tests__/mail-transport-health.test.ts` ("MailTransportHealth.observe" block) - nit - Nothing tests the path where a periodic tick joins a verification already in progress, which `startVerification()` documents and the change log names as a deviation. A mutation that marks only the verifications the timer starts passes all 38 tests. Fix asked: add a test that starts `check()` with a pending scripted `verify`, calls `runPeriodicCheck()` before it settles, and asserts a single outcome with `periodic: true`. Add a second test asserting that the following on-demand verification is `periodic: false`, which also guards finding 2.
4. `apps/api/src/services/email-health/email-health-monitor.ts:189-193`, `:246-250` and `:261-268` - nit - `flush()` is documented as "never rejects", and `deliver()` as "Never rejects", but both reject if the injected `EmailHealthLogger.error` throws inside the `catch`. In that case:
   - `void delivery.finally(...)` at `:248` creates a promise that rejects with no handler. In production that is an `unhandledRejection`, which `server.ts:31-34` turns into `process.exit(1)`;
   - `flush()` rejects in shutdown.

   Fix asked: guard the failure log with an inner `try/catch` (or attach `.catch(() => undefined)` to the tracked promise), so that `deliver()` truly cannot reject. Add a test with a logger double whose `error` throws.
5. `apps/api/src/server.ts:46` - nit - `detachEmailHealthMonitor()` runs before `server.close()`. A send from a request still draining during graceful shutdown (for example a submission's notification) is therefore no longer observed, and its failure raises no alert. Fix asked: move the detach into the `server.close` callback, before `flush()`, so in-flight requests are still monitored. Alternatively, keep the order and say in the comment that outcomes during draining are deliberately not alerted.
