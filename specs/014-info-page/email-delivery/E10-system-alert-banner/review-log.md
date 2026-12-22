# Review log: E10 Persisted system alert and admin banner

## 2026-12-22 - E10 re-review (baseline: 1391c78, reviewed: f1614f9)

E10 - PASS-WITH-NITS - blocking finding 1 is resolved (web suite green 3/3, isolated toggle test 5/5) and nits 2-5
are addressed with tests that fail on the old behaviour; the change log's cause analysis and one new comment are
inaccurate. E10 introduces no product bug.

**Finding 1 (first review), verified by experiment:**
- The banner cannot delay `/me` in production: `AdminShell` (`App.tsx:362-364`) renders nothing until `auth.user`
  exists, which only `/me` sets (`AuthProvider.tsx:55`).
- Instrumented pre-fix test: fetch order `/auth/me`, then `/system-alerts/active`; `data-theme-mode` was already
  `light` at the click, yet the test failed 3/3. The adoption effect (`ThemeProvider.tsx:188-203`) writes the DOM at
  once while its `setThemeModeState('light')` re-render is pending; TopBar's `cycleTheme` closure still holds
  `system`, so the click sends `system -> light`.
- The new wait on `data-theme-mode` is met on its first check; what lets the re-render commit is RTL's
  `asyncWrapper` draining a `setTimeout(0)`. Either the wait or the 200 route alone makes the test pass.

**Re-run by the reviewer:**
- `pnpm --filter @modular-house/web test:run` x3 -> each `Test Files 80 passed (80)`, `Tests 708 passed (708)`; 0
  `[SystemAlertBanner] Failed` lines
- `npx vitest run src/admin/shell/persistence.test.tsx -t "toggling dark mode"` x5 -> each passed
- pre-fix `persistence.test.tsx` against f1614f9 -> failed 3/3 (failure reproduces)
- `SystemAlertBanner.test.tsx` -> 12 passed; nit-3 mutation (`setAlerts([])` removed) -> 1 failed; nit-5 with the
  1391c78 banner -> 1 failed (suffix appended to another kind)
- `npx vitest run tests/integration/system-alerts.test.ts` x3 -> 10 passed; `system-alerts-*` users on 5434 stay at
  17 across runs (earlier runs' leftovers; new runs clean up)
- `pnpm lint` -> exit 0; `pnpm typecheck` -> exit 0

**Typing audit:** `any` found: none; no added `as`, `!.` or `!)`.

**Secrets audit:** none. `new MailerService(` in source only at `mailer.ts:653`.

**Diff audit:** `git diff --name-only 1391c78 f1614f9` lists 8 files; each is named in the newest change-log entry:
yes. Dependency or lockfile changes: none.

**Findings:**
1. E10 `change-log.md` ("Cause of finding 1") and `persistence.test.tsx:182-187,218-223` - nit - the cause analysis
   is wrong (see above) and the wait asserts a state the click handler does not read. Fix: wait on React-rendered
   state (the toggle's sun icon) and correct the text.
2. `apps/api/src/services/system-alerts.ts:76-82` - nit - the monitor does not deliver reports in sequence
   (`email-health-monitor.ts:246-252`); a `down` raise and a `recovered` resolve can overlap, leaving the alert
   active after recovery if the resolve runs first. Fix: reword; optionally serialise the channel's writes.
3. `apps/web/src/admin/shell/SystemAlertBanner.tsx:42-46` - cosmetic - the constant sits between two imports.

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
