# Change log: E07 Alert event model and channel interface

## [2026-12-22T12:45:00+00:00] - review nits, committed with E08 (`feat(api): raise email health alerts from the mail transport outcomes`)

**Outcome sought:** address findings 1 to 4 of `review-log.md` (PASS-WITH-NITS).
**Sources:** `E07-alert-channel-contract/review-log.md`; implementation-script.md, "Typing rules" and "Code and
comment rules".

### Changes
- Finding 1: `log-alert-channel.ts` exports `EmailHealthLogFields` (each member documented) and types the entry
  with it; `EmailHealthLogger` takes `object` fields, with a comment that it mirrors Pino's signature. The test
  double follows the interface.
- Finding 2: class-level JSDoc on `LogAlertChannel`, a comment on `name`, and `@default logger` on the
  constructor parameter.
- Finding 3: `notify()` now documents that it rejects only if the injected logger throws, and that the monitor
  isolates the rejection.
- Finding 4: inline comments on the ISO 8601 serialisation and the level lookup.

### Checks
- `npx vitest run src/services/email-health src/services/__tests__/mail-transport-health.test.ts` ->
  `Tests 38 passed (38)`; lint, typecheck and the test typecheck exit 0.

### Deviations
- The fixes share E08's commit, because `index.ts` changes for both tasks.

## [2026-12-22T11:45:00+00:00] - feat(api): add the email health alert event model and log channel

**Outcome sought:** `apps/api/src/services/email-health/` contains `email-health.types.ts`
(`EmailHealthEventType`, `EmailHealthEvent`, `EmailHealthAlertChannel`), `log-alert-channel.ts`
(`LogAlertChannel`, one structured `logger.error` or `logger.info` entry with `alert: 'email-health'`) and an
`index.ts` barrel export.
**Sources:** plan.md, section "4. Alerting"; implementation-script.md, "Decisions already made", items 1, 3
and 6; "Typing rules".

### Red
- Test: `apps/api/src/services/email-health/__tests__/log-alert-channel.test.ts` (new)
- Failure seen: `Error: Cannot find module '../index.js' imported from '.../log-alert-channel.test.ts'`

### Green
- Files changed:
  - `apps/api/src/services/email-health/email-health.types.ts` (new: event kinds, payload, channel contract)
  - `apps/api/src/services/email-health/email-health-message.ts` (new: one-sentence event text shared by
    channels)
  - `apps/api/src/services/email-health/log-alert-channel.ts` (new: `LogAlertChannel`, `EmailHealthLogger`)
  - `apps/api/src/services/email-health/index.ts` (new: barrel export)
  - `apps/api/src/services/email-health/__tests__/log-alert-channel.test.ts` (new: 9 tests)
  - `specs/014-info-page/email-delivery/tasks.md` (E07 ticked)
- Passing run: `npx vitest run src/services/email-health` -> `Tests 9 passed (9)`

### Checks
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0; `npx tsc --noEmit -p tsconfig.test.json` -> no errors
- `npx vitest run` (in `apps/api`; file parallelism is off in `vitest.config.ts`) -> `Tests 613 passed`; the
  only failures were 4 red tests for E08, written while the run was in progress and not part of this commit

### Deviations
- `EmailHealthEvent.lastError` is an `EmailHealthErrorSummary` (`code?`, `responseCode?`) with no message
  text. Provider messages can quote hosts and account names, and Decision 6 allows codes only in alert
  payloads.
- Added `email-health-message.ts` (`formatEmailHealthMessage`) so the log entry and the webhook (E09) share
  one wording.
- The logger is injected (`EmailHealthLogger`, default: the application logger) so the test needs no module
  mocking. The error codes are nested under `lastError`, because the logger redacts a top-level `code` field.
- `degraded` is logged at `error`, as the task allows only `error` or `info`.

### Open for the owner
- none
