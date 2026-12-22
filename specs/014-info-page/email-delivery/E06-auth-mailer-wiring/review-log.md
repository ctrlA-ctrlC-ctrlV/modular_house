# Review log: E06 Auth email uses the shared mailer and fails loudly

## 2026-12-21 - E06 (baseline: cb67af0, reviewed: 4e016f7)

E06 - PASS - the three auth emails go through the shared `mailer` with `sendEmailOrThrow`, so the E-MAILFAIL
rollbacks now run on a real failed send (cause B), and `MailerService` is constructed only in `mailer.ts` (cause D)

**Done when, line by line:**
- [x] No `new MailerService()` outside `mailer.ts` - reviewer's own grep
  `grep -rn "new MailerService(" --include=*.ts apps/api` (node_modules and dist excluded): `src/services/mailer.ts:636`
  (the singleton) plus test files that inject a fake transport (`src/services/__tests__/mailer.test.ts:111`,
  `mail-transport-health.test.ts:148,162`) and the E06 test's mock. Test "constructs MailerService only in
  services/mailer.ts" scans `src` (skipping `__tests__` and `*.test.ts`/`*.spec.ts`) and passes.
- [x] `AuthService` defaults to the `mailer` singleton and still accepts an injected one -
  `services/auth.ts:25` imports `mailer` and only the type of `MailerService`; `:129`
  `this.mailerService = mailerService ?? mailer`. The constructor's optional fourth parameter is unchanged.
- [x] The routes use a shared instance - `routes/admin/auth.ts:12` imports `mailer`; the per-request
  `new MailerService()` in the resend and forgot-password handlers is gone. The change log records why the routes
  use the singleton rather than injection (the task allows either).
- [x] All three sends use `sendEmailOrThrow` - `services/auth.ts:264` (OTP issue), `routes/admin/auth.ts:315` (resend),
  `:400` (reset).
- [x] OTP resend -> 503 and the code is revoked - catch block calls `revokeByChallengeId` and returns 503 with a
  non-technical message. Test "resend-code: a failed code email returns 503 and revokes the new code" (0 unconsumed
  codes).
- [x] Password reset -> neutral 200, token revoked, no `PASSWORD_RESET_REQUESTED` row - catch block calls
  `revokeByRawToken`; `emailSent` stays false, so `recordAudit` is skipped; the single neutral 200 is unchanged. Test
  "forgot-password: ..." checks 200, the neutral message, 0 tokens and 0 audit rows.
- [x] First OTP issue rolls back - catch block in `AuthService.login` revokes the challenge and returns 503. Test
  "login: a failed code email returns 503 and rolls back the issued code" (no `challengeId`, 0 codes).
- [x] Tests pass and the API suite is green with `--no-file-parallelism` (see re-run below).

**E-MAILFAIL (012 plan section 4.2):** clear non-technical error, no session granted, code or token not left
usable, user can retry - all met for the three flows. Auth send failures now also reach the shared
`MailTransportHealth`, so they count toward E08 alerting.

**Test double typing:** `vi.mock` uses `importOriginal<typeof import('../../src/services/mailer.js')>()` (a type
argument, not a cast). `FailingMailerService extends actual.MailerService` and the fake transport is typed as the
real `MailTransport`; the constructor takes the real `MailerDependencies`. No `as`, `!` or `@ts-*`. The test passes
`tsc -p tsconfig.test.json`, which includes `tests/**/*`. The factory's return object is not checked against the
module type by Vitest, which is inherent to `vi.mock`. The module-level real singleton created by `importOriginal`
is never used for a send or verify, so no SMTP connection is opened.

**Existing tests:** `git diff cb67af0 4e016f7 -- apps/api/tests` (14 existing files) only adds
`sendEmailOrThrow` to each mailer mock: 12 files share the existing `sendEmail` mock (so rejected-send
simulations and call assertions still bite), `legacy-removed.test.ts` adds its own resolved mock (it asserts
nothing on the mailer), and `tests/unit/auth.test.ts` restructures its mock to also export `mailer`. The only
removed lines are that mock's old object literal. No assertion was removed or weakened.

**Route failure logs:** the reviewer's run shows
`"error":{"attempts":1,"smtpCode":535,"name":"EmailDeliveryError"},"userId":"...","msg":"OTP email send failed"`.
The error's message and `cause` are non-enumerable, so the Nodemailer error (which can quote the address) does not
reach the log.

**Revert check:** with `routes/admin/auth.ts` and `services/auth.ts` from `cb67af0`, all 4 tests in
`email-delivery-auth.test.ts` fail on values: login and resend `expected 200 to be 503`, reset `expected 1 to be +0`,
cause D `expected [ 'routes/admin/auth.ts', ...(2) ] to deeply equal [ 'services/mailer.ts' ]`. Restored with
`git checkout HEAD -- <paths>`; `git status` clean.

**Re-run by the reviewer:**
- `npx vitest run src/services/__tests__/mailer.test.ts tests/integration/email-delivery-auth.test.ts` (apps/api) ->
  2 files, 23 passed
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0
- `npx tsc --noEmit -p tsconfig.test.json` (apps/api) -> exit 0
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` -> Test Files 67 passed (67), Tests 601 passed
  (601), as the change log says
- `npx vitest run --coverage` (apps/api) -> exit 0, thresholds met; `src/services/auth.ts` 100% statements, branches,
  functions and lines

**Typing audit:** `any` found: none. The single grep hit is the English word "any" in the test header ("any directly
constructed `MailerService`"). No `as` casts, `!`, `@ts-ignore` or `@ts-expect-error`. `unknown` uses: none added.

**Secrets audit:** credentials, recipient addresses or message bodies in logs, health output or alert payloads:
none. The grep hits are the word "password" in imports, route names, comments, the unchanged reset email text and
test names; the test-only password `ValidPass123!` (hashed into the local test database); and the test user
address on the reserved `example.com` domain. The new route logs carry only `attempts`, `smtpCode`, `name` and
`userId`.

**Diff audit:** `git diff --name-only cb67af0 4e016f7` lists 19 files. Each is named in the change log: yes (2 source
files, the new integration test, the 13 integration and 1 unit test files listed, `tasks.md`, `change-log.md`).
Dependency or lockfile changes: none. The commit message is one line with no body or trailer.

**Findings:** none
