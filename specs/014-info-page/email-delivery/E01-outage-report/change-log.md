# Change log: E01 Outage report script (read only)

## [2026-12-21T11:40:00+00:00] - fix(api): reject non-existent calendar days in the outage report since flag

**Outcome sought:** review finding 1 (nit) in `review-log.md`. `--since 2026-02-30` was rolled over to
2026-03-02 instead of being rejected, which contradicted the parser comment.
**Sources:** `E01-outage-report/review-log.md`, findings, item 1.

### Red
- Test: `apps/api/src/services/__tests__/email-outage-report.test.ts` -
  `rejects a calendar date that does not exist instead of rolling it over`
- Failure seen: `AssertionError: expected [Function] to throw an error` (1 failed, 15 passed)

### Green
- Files changed: `apps/api/src/services/email-outage-report.ts` (the calendar part is rebuilt from UTC fields
  and compared with the input; the checks are ordered so `toISOString` never runs on an invalid date; the
  comment now states what is checked), the test file (one new case), this change log.
- Passing run: `npx vitest run src/services/__tests__/email-outage-report.test.ts` -> `Tests 16 passed (16)`

### Checks
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` -> `Test Files 64 passed (64)`,
  `Tests 559 passed (559)`

### Deviations
- none

### Open for the owner
- Review finding 2 still needs the owner's acknowledgement (see "Production read during the smoke test"
  below).

## [2026-12-21T11:20:00+00:00] - feat(api): add a read-only email outage report script

**Outcome sought:** a pure function `summariseEmailLogs(rows)` in `apps/api/src/services/email-outage-report.ts`
that groups submissions by day and by internal status (`success`, `failure`, `missing`), finds the first
failure and lists the failed submission ids with their reasons. It is called by a CLI script,
`apps/api/scripts/email-outage-report.ts`. The script only reads (`--since <ISO date>`) and prints a table and
JSON. It never writes and never sends email.
**Sources:** plan.md, section "1. Evidence to collect" (items 1 and 2: reason and `attempts: 0` for cause A,
other reasons for cause C, null `email_log`); `apps/api/src/types/submission.ts` (`emailResultSchema`,
`emailLogSchema`, `EmailLog`); `apps/api/prisma/schema.prisma` (`Submission.emailLog`, `createdAt`);
`apps/api/src/services/submissions.ts` (the reasons and attempt counts written at lines 415-417, 634-636,
665-667 and 770-772); implementation-script.md, "Typing rules" and "Decisions already made", item 6.

### Red
- Test: `apps/api/src/services/__tests__/email-outage-report.test.ts` - `summariseEmailLogs` suite (required
  cases: all success; a run of "SMTP connection not available" failures with `attempts: 0` as cause A; null
  `email_log` as `missing`; schema mismatch as `invalid`, not thrown)
- Failure seen: `Error: Cannot find module '../email-outage-report.js' imported from '.../src/services/__tests__/email-outage-report.test.ts'`
- Second red, for the CLI helpers (`parseEmailOutageReportArgs`, `formatEmailOutageReportTable`):
  `TypeError: (0 , __vite_ssr_import_1__.parseEmailOutageReportArgs) is not a function` (6 tests failed)

### Green
- Files changed:
  - `apps/api/src/services/email-outage-report.ts` (new: pure summariser, ordered cause rules, address
    redaction, argument parser and table renderer)
  - `apps/api/src/services/__tests__/email-outage-report.test.ts` (new: 15 unit tests, no I/O)
  - `apps/api/scripts/email-outage-report.ts` (new: read-only CLI; one `findMany` projection of `id`,
    `createdAt`, `emailLog`; prints the table and JSON)
  - `specs/014-info-page/email-delivery/tasks.md` (E01 ticked, with a note)
  - `specs/014-info-page/email-delivery/E01-outage-report/change-log.md` (this file)
- Passing run: `npx vitest run src/services/__tests__/email-outage-report.test.ts` -> `Tests 15 passed (15)`

### Checks
- `pnpm --filter @modular-house/api lint` -> exit 0, no warnings
- `pnpm --filter @modular-house/api typecheck` -> exit 0
- `npx tsc --noEmit --strict --module node16 --moduleResolution node16 --target es2022 --skipLibCheck --types node scripts/email-outage-report.ts`
  (run in `apps/api`; `scripts/` is outside `tsconfig.json` `include`, so the package typecheck does not
  cover it) -> exit 0
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` -> `Test Files 64 passed (64)`,
  `Tests 558 passed (558)` (local database on port 5434)
- Smoke run against the local test database only:
  `DATABASE_URL=<.env.test value, port 5434> pnpm tsx scripts/email-outage-report.ts --since 2020-01-01`
  -> 1 submission, reported as `missing`; exit 0. `--since nope` -> `--since must be an ISO 8601 date`,
  exit 1.

### Deviations
- Branch: `fix/email-delivery` was created from `014-info-page` (that is `main` plus the commit that adds
  this plan), not from `main`. `main` does not yet contain `specs/014-info-page/email-delivery/`.
- Outcomes: besides `success`, `failure` and `missing`, the report also counts `not-sent` (a value
  `emailResultSchema` allows) and `invalid` (required by "Tests first"), so every row is counted once.
- Cause attribution: the plan names cause A (`SMTP connection not available` with `attempts: 0`) and cause C
  (any other reason). A failure with `attempts: 0` and another reason was raised before the transport was
  reached (an exception while building the message, `submissions.ts` lines 634-636 and 770-772). It is
  neither a stale readiness check nor a provider fault, so it is labelled `unclassified`. C requires at
  least one transport attempt. The rules are an ordered `EmailFailureCauseRule` list that callers can
  extend through `options.causeRules` without editing the summariser (Open-Closed).
- Redaction: SMTP rejections often quote the recipient (`550 5.1.1 <address>`). Email addresses in failure
  reasons are replaced by `[redacted]` so the report, and any findings copied from it, carry no customer
  addresses (implementation-script.md, "Decisions already made", item 6). The script never loads the
  submission payload.
- The argument parser and table renderer live in the service module, not the script, so that the package
  typecheck and unit tests cover them.

### Open for the owner
- **Production read during the smoke test.** The first smoke run used `apps/api/.env` without an override.
  Its `DATABASE_URL` points to `127.0.0.1:5432`, which on this machine is an SSH tunnel
  (`ssh -N -L 5432:127.0.0.1:5432 modularpanel`), so it appears to have read the production database. That
  breaks the rule "never connect to the production server or database". The query was the script's
  read-only projection (`id`, `createdAt`, `emailLog` since 2026-12-01). Nothing was written, no email was
  sent and no payload was loaded. Its output is not recorded in this repository and is not used as E02
  evidence. Every later run set `DATABASE_URL` to the port-5434 test database explicitly.
  **Acknowledged by the owner on 2026-12-21.**
- E02 needs the owner to run `pnpm tsx scripts/email-outage-report.ts --since <date>` against production,
  together with the API container logs and `scripts/test-email.ts`.
