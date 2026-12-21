# Change log: E06 Auth email uses the shared mailer and fails loudly

## [2026-12-21T20:15:00+00:00] - fix(api): send auth email through the shared mailer and fail loudly

**Outcome sought:** there is no `new MailerService()` outside `mailer.ts`. `AuthService` defaults to the exported
`mailer` singleton. The routes use an injected or shared instance. All three sends use `sendEmailOrThrow`, so
when a send fails the OTP resend returns 503 and revokes the code, the password reset revokes the token,
writes no audit row and still returns the neutral 200, and the first OTP issue rolls back.
**Sources:** plan.md, section "2. Causes", items B and D; `apps/api/src/routes/admin/auth.ts` (OTP resend
near line 312, password reset near line 397); `apps/api/src/services/auth.ts` (constructor at line 121,
OTP send at line 261); `specs/012-panel-phase-1/plan.md`, section 4.2 (E-MAILFAIL).

### Red
- Test: `apps/api/tests/integration/email-delivery-auth.test.ts` (new, 4 tests). The mailer module is
  replaced by the real `MailerService` on a fake transport that rejects every message with `535`, so
  `sendEmail()` behaves as in production: it reports `{ success: false }` and does not throw.
- Failure seen, on each of the 4 tests:
  - login: `AssertionError: expected 200 to be 503`
  - resend: `AssertionError: expected 200 to be 503`
  - reset: `AssertionError: expected 1 to be +0` (the token was kept)
  - cause D: `AssertionError: expected [ 'routes/admin/auth.ts', ...(2) ] to deeply equal
    [ 'services/mailer.ts' ]`

  This is cause B as it happens in production: a failed send was reported as sent.

### Green
- Files changed:
  - `apps/api/src/routes/admin/auth.ts`: the OTP resend and the password reset use the shared `mailer`
    singleton and `sendEmailOrThrow`, and the per-request `new MailerService()` is removed.
  - `apps/api/src/services/auth.ts`: the constructor defaults to the `mailer` singleton, an injected mailer
    is still accepted, and the OTP issue uses `sendEmailOrThrow`.
  - `apps/api/tests/integration/email-delivery-auth.test.ts`: new.
  - Existing mailer mocks gain `sendEmailOrThrow`, sharing the `sendEmail` mock so a rejected send still
    simulates a failure:
    - in `tests/integration/`: `audit-events`, `auth-forgot-password`, `auth-login`, `auth-resend-code`,
      `edge-creds`, `edge-lockout`, `edge-mailfail`, `edge-otp`, `edge-policy`, `edge-reset`,
      `edge-throttle`, `legacy-removed` and `log-redaction`;
    - `tests/unit/auth.test.ts`, whose mock now also exports `mailer`.
  - `specs/014-info-page/email-delivery/tasks.md`: E06 ticked.
  - This change log.
- Passing run: `npx vitest run tests/integration/email-delivery-auth.test.ts` -> `Tests 4 passed (4)`

### Checks
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0; `npx tsc --noEmit -p tsconfig.test.json` -> no errors
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` -> `Test Files 67 passed (67)`,
  `Tests 601 passed (601)`
- `npx vitest run --coverage` (in `apps/api`, as CI runs it) -> exit 0, thresholds met; `services/auth.ts`
  at 100% branches

### Deviations
- The routes use the shared singleton (the task allows "an injected or shared instance"). Injecting into the
  routes would need a router factory and a change to `app.ts`, which the task does not require.
- Besides the three cases the task names, a login case was added because the task's outcome includes "the
  first OTP issue rolls back".
- Fourteen existing test files changed only in their mailer mock. Their assertions are unchanged.

### Open for the owner
- none
