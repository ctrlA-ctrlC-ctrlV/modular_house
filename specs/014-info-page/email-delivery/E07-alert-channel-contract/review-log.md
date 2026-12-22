# Review log: E07 Alert event model and channel interface

## 2026-12-22 - E07 (baseline: 60e4404, reviewed: 206d3d3)

E07 - PASS-WITH-NITS - the event model, channel contract, `LogAlertChannel` and barrel export work as the task asks, and the tests are real (they fail when the sources are removed or changed). The nits are about typing the log fields with a named interface instead of `Record<string, unknown>`, plus a few missing or inaccurate doc comments on the channel class.

**Done when, line by line:**
- [x] `email-health.types.ts` exports `EmailHealthEventType` (`'degraded' | 'down' | 'recovered'`, a string literal union), `EmailHealthEvent` (`type`, `occurredAt`, `consecutiveFailures`, `lastError`, `lastSuccessAt`) and `EmailHealthAlertChannel` (`readonly name`, `notify(event): Promise<void>`). Evidence: `apps/api/src/services/email-health/email-health.types.ts:40`, `:54-65`, `:68-76`.
- [x] `log-alert-channel.ts`: `LogAlertChannel` writes exactly one structured `error` entry (`degraded`, `down`) or `info` entry (`recovered`) with `alert: 'email-health'`. Evidence: `log-alert-channel.ts:54-58`, `:71-83`; tests "logs a %s event once at level %s" (3 cases) and "writes the event fields in a structured, searchable entry" pass.
- [x] `index.ts` barrel exports the types, `formatEmailHealthMessage`, `EMAIL_HEALTH_ALERT_TAG`, `LogAlertChannel` and `EmailHealthLogger`. Evidence: `apps/api/src/services/email-health/index.ts`; the test imports only from `../index.js`.
- [x] Tests first: `log-alert-channel.test.ts` checks the level and fields for each event type, and checks that no recipient address or message body is logged. Evidence: `__tests__/log-alert-channel.test.ts:77-105` (level and fields), `:138-151` (address regex and forbidden keys `to`, `subject`, `text`, `html`, `body`, `pass`, `user`).
- [x] The tests pass: `npx vitest run src/services/email-health` -> `Tests 9 passed (9)`.
- [x] Red confirmed by the reviewer:
  - With the four non-test source files deleted, the test file fails with `Error: Cannot find module '../index.js'`; it passed again after `git checkout 206d3d3 -- src/services/email-health`.
  - A mutation test (`degraded: 'error'` -> `'info'` in `LOG_LEVEL_BY_EVENT_TYPE`) makes "logs a degraded event once at level error" fail (`1 failed | 8 passed`); restored after.
- [x] Decision 1: no channel uses `MailerService`. `new MailerService(` appears only at `apps/api/src/services/mailer.ts:653`.
- [x] Decision 2 (Open-Closed): no existing file under `apps/` is changed; a new destination is a new `EmailHealthAlertChannel` class. `LOG_LEVEL_BY_EVENT_TYPE` is a `Record<EmailHealthEventType, ...>`, so the compiler forces a level for any new event kind.
- [x] Decision 3: no new dependencies.

**Re-run by the reviewer:**
- `npx vitest run src/services/email-health` (apps/api) -> 1 file, 9 tests passed.
- `pnpm --filter @modular-house/api lint` -> exit 0.
- `pnpm --filter @modular-house/api typecheck` -> exit 0.
- `npx tsc --noEmit -p tsconfig.test.json` (apps/api) -> exit 0, no errors.
- Note on the environment: the first typecheck run failed on Prisma model types in files this task does not touch (`submissions.ts`, `analyticsQuery.ts`), because `pnpm install --offline` in the fresh worktree did not leave a generated client in the worktree's store. After running `prisma generate` with `DATABASE_URL` pointed at port 5434 (no DB connection made), both typechecks exit 0. This is not a code defect.
- Removing the sources -> red (module not found). Mutating the level map -> 1 test red. Both restored; `git status` is clean.

**Typing audit:** `any` found: none. The single grep hit is the word "any" in a prose comment (`log-alert-channel.test.ts:146`, "No address of any kind"). No `as unknown as`, `@ts-ignore`, `@ts-expect-error` or non-null `!`. `as const` at `log-alert-channel.test.ts:141` is a literal narrowing, not a cast, so it is allowed.

`unknown` uses: `Record<string, unknown>` at:
- `log-alert-channel.ts:48` and `:50` (the `EmailHealthLogger` parameters);
- `log-alert-channel.ts:71` (the `fields` local in `notify`);
- the test double at `log-alert-channel.test.ts:40`, `:48` and `:52`.

None of these holds data from outside the program. The logger interface mirrors Pino's loose object signature, which is defensible at that boundary. But the `fields` object is a payload built inside this module, and "Typing rules" asks for payloads as named interfaces and `unknown` only for external input. See finding 1.

**Secrets audit:** credentials, recipient addresses or message bodies in logs, health output or alert payloads: none.
- The secrets grep (`MAIL_PASS|password|webhook_url|@domain`) on `git diff 60e4404 206d3d3` returns no hits.
- `EmailHealthEvent` has no field for a message, host, credential, recipient or body.
- `lastError` is copied field by field (`code`, `responseCode`), so extra properties on a runtime object cannot leak (`log-alert-channel.ts:78-81`).
- The test asserts that the serialised entries contain no email-shaped string and none of the content or credential keys.
- The change log says nested `lastError.code` is not redacted by Pino. This is correct: `REDACT_PATHS` in `apps/api/src/middleware/logger.ts` lists only the top-level `code` and `body.code`.

**Diff audit:** `git diff --name-only 60e4404 206d3d3` lists 7 files; each is named in the change log: yes. Dependency or lockfile changes: none.

**Deviations judged:**
1. `lastError` is a codes-only `EmailHealthErrorSummary`: accepted. The task does not fix the type of `lastError`, Decision 6 allows only "SMTP codes or error codes" in alert payloads, and the deviation is recorded in `tasks.md`.
2. The extra file `email-health-message.ts`: accepted. It is a small, cohesive helper that E09 can reuse, with no effect on existing code, and it is recorded in the `tasks.md` note.
3. The logger injected through the constructor: accepted. It follows Decision 5's spirit (tests need no module mocking), and the default leaves production behaviour unchanged. See finding 2 for its documentation.
4. `degraded` logged at `error`: accepted. The task allows only `error` or `info`, and plan section 4 names `logger.error` as the always-on channel.

**Findings:**
1. `apps/api/src/services/email-health/log-alert-channel.ts:71` - nit - `fields` is typed `Record<string, unknown>`, an untyped bag for a payload built entirely in this module. Fix asked: declare an exported named interface (for example `EmailHealthLogFields` with `alert: typeof EMAIL_HEALTH_ALERT_TAG`, `event: EmailHealthEventType`, `occurredAt: string`, `consecutiveFailures: number`, `lastSuccessAt: string | null`, `lastError: EmailHealthErrorSummary | null`, each member with a JSDoc line) and type `fields` with it. The `EmailHealthLogger` parameters at `:48` and `:50` may then take `object` (which Pino accepts) or stay as they are with a one-line comment explaining that they mirror Pino's signature.
2. `apps/api/src/services/email-health/log-alert-channel.ts:60-67` - nit - Three documentation gaps:
   - The `LogAlertChannel` class has no JSDoc block.
   - `readonly name = 'log'` (`:61`) has no comment.
   - The constructor default is written as prose ("Defaults to the application logger.") instead of the `@default` tag that "Typing rules" asks for on optional dependencies.

   Fix asked: add a class-level JSDoc summarising the channel, a one-line comment on `name`, and `@default logger` on the `log` parameter.
3. `apps/api/src/services/email-health/log-alert-channel.ts:69` - nit - "Never rejects." is only true for the default Pino logger. An injected `EmailHealthLogger` that throws synchronously makes the `async notify` reject. Fix asked: reword it, for example "Rejects only if the injected logger throws; the monitor isolates such rejections (see `EmailHealthAlertChannel.notify`)".
4. `apps/api/src/services/email-health/log-alert-channel.ts:70-82` - nit - The `notify` body has one inline comment. "Code and comment rules" asks for a comment on each block and key line. Fix asked: add short comments on why timestamps are serialised to ISO 8601 strings (stable, searchable log values) and on the level lookup at `:83` (the level comes from the event kind through `LOG_LEVEL_BY_EVENT_TYPE`, so a new kind is a compile error until it is mapped).
