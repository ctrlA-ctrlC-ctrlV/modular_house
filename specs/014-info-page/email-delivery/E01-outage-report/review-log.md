# Review log: E01 Outage report script (read only)

## 2026-12-21 - E01 (baseline: 0956cf3, reviewed: 7e6a267)

E01 - PASS-WITH-NITS - the summariser, tests and read-only CLI meet the task, and the checks pass; one parser comment overstates its validation, and the owner must acknowledge the production read during the coder's smoke test

**Done when, line by line:**
- [x] The tests pass - `npx vitest run src/services/__tests__/email-outage-report.test.ts` (in `apps/api`) -> `Tests 15 passed (15)`. The four required cases are present: all success (test file line 73), an "SMTP connection not available" run with `attempts: 0` as cause A (line 93), a null `email_log` as `missing` (line 115), and a schema mismatch as `invalid`, not thrown (line 130).
- [x] Tests fail without the change - `src/services/email-outage-report.ts` moved out of the tree, then the same command -> `Error: Cannot find module '../email-outage-report.js'`, `Test Files 1 failed (1)`. The file was restored (SHA-1 `e8e0f625...` before and after) and `git status --short` was empty.
- [x] `pnpm --filter @modular-house/api typecheck` passes - exit 0.
- [x] `pnpm --filter @modular-house/api lint` passes - exit 0, `--max-warnings 0`.
- [x] Outcome: `summariseEmailLogs(rows)` is a pure function in `apps/api/src/services/email-outage-report.ts:271`. It groups by UTC day (`:329`) and by internal status, records the first failure (`:345`) and lists failed ids with redacted reasons (`:316-322`).
- [x] Outcome: the CLI `apps/api/scripts/email-outage-report.ts` makes a single `findMany` projection of `id`, `createdAt` and `emailLog` (`:53-57`). It does not import the mailer and does not load the payload. It prints a table and JSON. Writes: none.

**Re-run by the reviewer:**
- `npx vitest run src/services/__tests__/email-outage-report.test.ts` -> 15 passed.
- `pnpm --filter @modular-house/api lint` -> exit 0. `pnpm --filter @modular-house/api typecheck` -> exit 0.
- `npx tsc --noEmit --strict --module node16 --moduleResolution node16 --target es2022 --skipLibCheck --types node scripts/email-outage-report.ts` -> exit 0. `npx eslint scripts/email-outage-report.ts --max-warnings 0` -> exit 0.
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` -> `Test Files 64 passed (64)`, `Tests 558 passed (558)`, exit 0 (local database on port 5434).
- Smoke run against the local test database only. `DATABASE_URL` was taken from `apps/api/.env.test` and checked to contain `:5434/`. `pnpm tsx scripts/email-outage-report.ts --since 2020-01-01` -> 1 submission, `missing`, exit 0. `--since nope` -> `--since must be an ISO 8601 date`, exit 1.
- The cause rules were checked against `apps/api/src/services/submissions.ts`. Lines 415-417 and 665-667 write `SMTP connection not available` with `attempts: 0`. Lines 634-636 and 770-772 write `attempts: 0` with an exception message. Lines 311, 612, 620, 747 and 756 copy `MailerService.sendWithRetry`'s `attempt`, which is at least 1. So `attempts > 0` means the transport was reached, which is what cause C requires.

**Typing audit:** `any` found: none. Every grep hit is the English word "any" in a comment or the change log (diff lines 426, 467, 567, 634, 639, 916, 922). There are no `as` casts, no `as unknown as`, no `@ts-ignore` or `@ts-expect-error`, and no non-null `!`. `unknown` uses:
- `EmailOutageReportRow.emailLog` (`email-outage-report.ts:79`): the raw `submissions.email_log` JSON. This is external data, narrowed with `emailLogSchema.safeParse` at `:301` before use.
- The `.catch((error: unknown) => ...)` in `scripts/email-outage-report.ts:70`: a rejection value from Prisma, which is external. It is narrowed with `instanceof Error`.

**Secrets audit:** credentials, recipient addresses or message bodies in logs, health output or alert payloads: none.
- Hits: `someone@example.com` (test fixture, diff lines 304 and 310) and `<user@example.com>` (doc comment, diff line 432). Both are placeholder addresses on the reserved `example.com` domain, used to prove that redaction works. Neither is emitted.
- The CLI never selects the payload. It redacts addresses in reasons (`EMAIL_ADDRESS_PATTERN`, `:62`). On error it prints only `error.message`.
- `MAIL_PASS`, `password` and `webhook_url`: no hits.

**Diff audit:** `git diff --name-only 0956cf3 7e6a267` lists 5 files. Each is named in the change log: yes. The files are `apps/api/scripts/email-outage-report.ts`, `apps/api/src/services/__tests__/email-outage-report.test.ts`, `apps/api/src/services/email-outage-report.ts`, `specs/014-info-page/email-delivery/E01-outage-report/change-log.md` and `specs/014-info-page/email-delivery/tasks.md`. Dependency or lockfile changes: none. The diff has no non-ASCII characters, so no emoji. Reviewer step 5 (`new MailerService(` only in `mailer.ts`) applies from E06 on. The existing hits in `routes/admin/auth.ts` and `services/auth.ts` are cause D, which this task does not touch.

**Code quality:** All three new files open with a documentation header (purpose, responsibilities or guarantees, collaborators, extension points or usage) in the style of `submissions.ts`. The inline comments are in documentation style, with no first person and no directives. Exported interfaces and types are named, and their members have JSDoc lines. The optional `causeRules` member has an `@default`. Constants are `SCREAMING_SNAKE_CASE`. The cause attribution is an ordered `EmailFailureCauseRule` list that can be extended through `options.causeRules`, so it is open for extension without editing the summariser (Open-Closed). A test covers this (line 194).

The listed deviations are reasonable:
- Counting `not-sent` and `invalid` ensures every row is counted exactly once.
- Labelling `attempts: 0` non-A failures `unclassified` matches the code paths cited above. These are exceptions raised before the transport is reached, not provider faults. The reason is still printed, so the owner keeps the information the plan wanted.
- Redaction follows "Decisions already made", item 6.
- Putting the parser and table renderer in the service module brings them under typecheck and unit tests.
- The branch base is outside the code and is recorded.

**Findings:**
1. `apps/api/src/services/email-outage-report.ts:406-409`, nit. The comment says the Date check "rejects impossible values such as month 13". It does reject `2026-13-01`, but `new Date('2026-02-30')` rolls over to 2026-03-02 and is accepted silently. Fix asked for: add a round-trip check (the parsed date's `YYYY-MM-DD` must equal the input's date part), or reword the comment to say that only unparseable values are rejected. This has no effect on the evidence the owner will collect.
2. Process (not a code defect), owner acknowledgement needed. The change log's "Open for the owner" records that the coder's first smoke run used the default `apps/api/.env`. That file's `DATABASE_URL` points through the SSH tunnel at the production database. This broke the rule "never connect to the production server or database". The query was the script's read-only projection, and nothing was written or sent. Its output is not committed and is not used as evidence. No code fix is asked for. Fix asked for: the owner confirms that they accept this. For every later task, any script or Prisma command run by an agent sets `DATABASE_URL` explicitly to the port-5434 value from `apps/api/.env.test` and checks the port first.
