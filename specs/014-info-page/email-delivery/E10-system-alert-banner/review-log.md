# Review log: E10 Persisted system alert and admin banner

## 2026-12-22 - E10 (baseline: 4ab5210, reviewed: c75a1e4)

E10 - FAIL - the API side, the banner and the E09 nit fixes are correct and covered by tests, but composing the
banner into `AdminShell` makes an existing web test fail, so `pnpm --filter @modular-house/web test:run` is red.

**Done when, line by line:**
- [x] Prisma model `SystemAlert` with a migration - `apps/api/prisma/schema.prisma:413-439`,
  `prisma/migrations/20261222120000_add_system_alerts/migration.sql` (additive: enum, table, index).
- [x] Migration applies on 5434 - `prisma migrate status` -> "Database schema is up to date!"; read-only
  `migrate diff` -> "This is an empty migration."
- [x] `SystemAlertChannel` opens a row on `down`, resolves it on `recovered`, writes nothing on `degraded` -
  `system-alert-channel.ts:64-80`; mutations (always-create, raise on degraded, no-op recovered) each fail tests.
- [x] `GET /admin/system-alerts/active` behind `authenticateJWT` - `system-alerts.ts:41`, `app.ts:79`; 401 without or
  with an invalid token; removing the guard fails both tests; projection serves `id, kind, message, raisedAt,
  lastSuccessAt` only.
- [x] Dismiss-free banner with the exact text - `SystemAlertBanner.tsx:206`; test asserts the sentence and no button.
- [x] `role="alert"`, admin tokens, no technical error text - `SystemAlertBanner.tsx:203-204`; role mutation fails 4 tests.
- [x] Nothing on empty list or fetch error, error logged - removing the log fails its test.
- [x] Response validated as external input - `isActiveSystemAlert` (`SystemAlertBanner.tsx:68-101`); mutation fails.
- [x] Open-Closed - `AppShell.tsx`, `TopBar.tsx` unchanged; banner composed in `AdminShell` (`App.tsx:405-408`).
- [x] Tests fail without the change - API: 12 of 49 fail with the source reverted; web test fails to import.
- [ ] "Done when: the tests pass" - not met at web-suite level (finding 1).

**Re-run by the reviewer:**
- `npx vitest run tests/integration/system-alerts.test.ts src/services/email-health src/config` -> 49 passed
- `npx vitest run` (apps/api) -> `Test Files 72 passed (72)`, `Tests 659 passed (659)`
- `npx tsc --noEmit -p tsconfig.test.json` -> exit 0; `pnpm lint` -> exit 0; `pnpm typecheck` -> exit 0
- `npx vitest run src/admin/shell/SystemAlertBanner.test.tsx` -> 10 passed
- `pnpm --filter @modular-house/web test:run` -> `Tests 1 failed | 705 passed (706)`:
  `persistence.test.tsx > toggling dark mode PUTs the new themeMode...` (fails 4/4 alone; passes 5/5 with the
  baseline `App.tsx`)

**Typing audit:** `any` found: none (hits are a comment and two `expect.any(String)`). No `as`, `@ts-*` or `!`.
`unknown` uses: response body and caught errors in `SystemAlertBanner.tsx`, supertest bodies in
`system-alerts.test.ts`, a caught error in `env-alerts.test.ts` - all external input.

**Secrets audit:** credentials, recipient addresses or message bodies in logs, health output or alert payloads:
none. The stored message is a fixed constant; `lastError` is never persisted. `new MailerService(` in source only
at `mailer.ts:653`.

**Diff audit:** `git diff --name-only 4ab5210 c75a1e4` lists 20 files; each is named in the E10 change log or the
E09 nit-fix entry it points to: yes. Dependency or lockfile changes: none.

**E09 findings carried in this commit:** 1-4 resolved (format-selection test, cast removed, env validation tests,
import-free format module).

**Findings:**
1. `apps/web/src/App.tsx:405-408` with `apps/web/src/admin/shell/persistence.test.tsx` - blocking - the banner's
   request hits the test fetch router's 404 fallback, which shifts the shell's theme hydration against the click;
   "toggling dark mode" sends `light`. Fix: find whether this is a real ordering bug in the shell and fix it if so;
   at minimum route `/admin/system-alerts/active` to `200 { alerts: [] }` in App-level test mocks; run the web suite
   three times green and record the counts.
2. `apps/api/src/services/system-alerts.ts:76-79` - nit - the transaction does not prevent two concurrent raises
   both inserting under READ COMMITTED; reword, or make it real (advisory lock).
3. `SystemAlertBanner.tsx:172-178` - nit - no test that a failed refresh clears a showing banner.
4. `apps/api/tests/integration/system-alerts.test.ts:65-89,167-170` - nit - the session user is never deleted.
5. `SystemAlertBanner.tsx:34-35,206` - nit - "Last successful send" is appended to every alert kind; restrict it to
   `email-delivery` or correct the header.
