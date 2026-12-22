# Change log: E11 GET /health/email

## [2026-12-22T15:50:00+00:00] - feat(api): add a token-protected email health endpoint for uptime checks

**Outcome sought:** `GET /health/email` needs a `HEALTH_CHECK_TOKEN` bearer token or an admin JWT; it returns
`{ state, lastSuccessAt, lastVerifiedAt, consecutiveFailures, lastErrorCode }` with an SMTP code or error code only;
200 when `up`, 503 when `down` or `unknown`; it runs a TTL-honouring check so polling cannot flood the provider;
`GET /health` does not change. The token is documented in both `.env.example` files.
**Sources:** plan.md, section "4. Alerting" (`GET /health/email`); implementation-script.md, "Decisions already
made", items 6 and 7, and "Rules"; `apps/api/src/routes/health.ts`; `apps/api/src/routes/health.test.ts`.

### Red
- Tests:
  - `apps/api/src/routes/health-email.test.ts` (new, 14 tests)
  - `apps/api/src/services/__tests__/mail-transport-health.test.ts`, new block "MailTransportHealth.probe" (4 tests)
- Failures seen:
  - `Error: Cannot find module './health-email.js' imported from '.../src/routes/health-email.test.ts'`
  - `TypeError: health.probe is not a function` (4 of 4)

### Green
- Files changed:
  - `apps/api/src/services/mail-transport-health.ts`: new method `probe()`, which verifies only when the last
    verification attempt is older than the TTL (or there was none), in any state; concurrent calls share one
    verification. Existing methods are unchanged.
  - `apps/api/src/routes/health-email.ts` (new: `createEmailHealthRouter`, `EmailHealthSource`,
    `EmailHealthRouterOptions`, `EmailHealthResponse`, `EMAIL_HEALTH_PROBE_TIMEOUT_MS`)
  - `apps/api/src/app.ts`: mounts the router at `/health/email` with a lazy adapter over `mailer.health` (read per
    request, so suites that mock the mailer module are unaffected); `/health` is untouched
  - `apps/api/src/config/env.ts`: `config.health.checkToken` from `HEALTH_CHECK_TOKEN` (optional; at least 32
    characters; trimmed; the error does not echo the value)
  - `apps/api/src/config/__tests__/env-health.test.ts` (new, 3 tests)
  - `.env.example`, `apps/api/.env.example` (document `HEALTH_CHECK_TOKEN`)
  - the test files above; `specs/014-info-page/email-delivery/tasks.md` (E11 ticked)
- Passing run: `npx vitest run src/routes/health-email.test.ts src/services/__tests__/mail-transport-health.test.ts
  src/routes/health.test.ts` -> `Tests 39 passed (39)`

### Checks
- `pnpm --filter @modular-house/api lint` -> exit 0
- `pnpm --filter @modular-house/api typecheck` -> exit 0; `npx tsc --noEmit -p tsconfig.test.json` -> no errors
- `npx vitest run` (apps/api) -> `Test Files 74 passed (74)`, `Tests 679 passed (679)`

### Deviations
- The endpoint uses a new `MailTransportHealth.probe()` instead of `check()`. `check()` re-verifies a `down`
  transport at once (the E04 fix for cause A), so polling it while mail is down would verify on every request.
  `probe()` verifies at most once per TTL in every state, which is what "polling cannot flood the provider" needs.
  The test "triggers one verification for two quick calls" runs with the transport down.
- The wait for a verification is bounded (`EMAIL_HEALTH_PROBE_TIMEOUT_MS`, 10 s): a hung SMTP server yields the
  current snapshot (for example 503 `unknown`) instead of a hung request.
- The health-check token is compared in constant time (SHA-256 digests with `timingSafeEqual`), must be at least 32
  characters, and is optional: without it the endpoint accepts admin access tokens only.
- `lastErrorCode` is a string: the SMTP reply code when known (for example `"535"`), otherwise the error code (for
  example `"ECONNREFUSED"`), otherwise null.
- The response sets `Cache-Control: no-store`.
- The route lives in a new file (`health-email.ts`) mounted at `/health/email`, so `health.ts` and its tests are
  unchanged.

### Open for the owner
- Production: like `ALERT_WEBHOOK_URL`, `HEALTH_CHECK_TOKEN` must reach the server's `.env` through
  `.github/workflows/cd.yml` (see the E09 change log); E14's launch checklist will list it.
- Configure the uptime checker to call `GET https://<domain>/api/health/email` with the bearer token and alert on a
  non-200 status. The `/api` prefix assumes the reverse proxy maps `/api` to the API, as `VITE_API_BASE_URL` does;
  confirm it on the server.
