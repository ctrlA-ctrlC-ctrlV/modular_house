# Change log: E10 Persisted system alert and admin banner

## [2026-12-22T20:30:00+00:00] - fix(api,web): order the system alert writes and address the E10 re-review nits

**Outcome sought:** the three nits of the E10 re-review (`review-log.md`, 2026-12-22, PASS-WITH-NITS).
**Sources:** `E10-system-alert-banner/review-log.md` (re-review); `email-health-monitor.ts` (`emit`, `deliver`);
`apps/web/src/admin/theme/ThemeProvider.tsx`; `apps/web/src/admin/shell/TopBar.tsx`.

### Correction to the previous entry's "Cause of finding 1"
That analysis was wrong. `/me` is fetched before the banner's request (the banner mounts only once `/me` has set
the user), and `data-theme-mode` already reads `light` when the test clicks. The race is between the adoption
effect, which writes the DOM attribute at once, and its state re-render: until that render commits, the toggle's
handler still holds `system`, and a click cycles `system -> light`. The banner only changed the timing. The
previous wait on `data-theme-mode` passed because Testing Library's `waitFor` drains a macrotask, not because of the
condition it asserted.

### Red
- New test "applies a recovered report only after an earlier down report has been stored"
  (`apps/api/tests/integration/system-alerts.test.ts`, store-level, no database): failed with
  `expected [ 'resolve', 'raise' ] to deeply equal [ 'raise', 'resolve' ]`.

### Green
- Finding 2: `SystemAlertChannel` takes an optional `SerialTaskQueue` (default: its own) and applies its writes one at
  a time, so a `recovered` report cannot overtake a `down` write still running and leave the alert active. The
  `raise` comment in `system-alerts.ts` now names this ordering instead of the monitor.
- Finding 1: both toggle tests in `persistence.test.tsx` wait until the toggle button renders the adopted mode (the
  sun icon, the only toggle icon drawn with a `<circle>`; `TopBar.tsx` is not changed).
- Finding 3: `EMAIL_DELIVERY_ALERT_KIND` moved below the imports of `SystemAlertBanner.tsx`.
- Files changed: `apps/api/src/services/email-health/system-alert-channel.ts`,
  `apps/api/src/services/system-alerts.ts`, `apps/api/tests/integration/system-alerts.test.ts`,
  `apps/web/src/admin/shell/persistence.test.tsx`, `apps/web/src/admin/shell/SystemAlertBanner.tsx`.

### Checks
- `npx vitest run tests/integration/system-alerts.test.ts src/services/email-health` (apps/api) -> `Tests 44 passed (44)`
- `npx vitest run src/admin/shell/persistence.test.tsx` (apps/web), five runs -> each `Tests 5 passed (5)`
- `npx vitest run src/admin/shell/SystemAlertBanner.test.tsx` -> `Tests 12 passed (12)`
- `pnpm lint` -> exit 0; `pnpm typecheck` -> exit 0; `npx tsc --noEmit -p tsconfig.test.json` (apps/api) -> no errors
- `pnpm --filter @modular-house/api test:run -- --no-file-parallelism` -> `Test Files 76 passed (76)`,
  `Tests 692 passed (692)`
- `pnpm --filter @modular-house/web test:run` -> `Test Files 80 passed (80)`, `Tests 708 passed (708)`

## [2026-12-22T18:50:00+00:00] - fix(web,api): fix the E10 review FAIL and nits

**Outcome sought:** review-log.md (2026-12-22, FAIL): finding 1 (blocking) - the web suite is red because mounting
the banner breaks `persistence.test.tsx > toggling dark mode`; findings 2-5 (nits).
**Sources:** `E10-system-alert-banner/review-log.md`; `apps/web/src/admin/theme/ThemeProvider.tsx` (one-time `/me`
adoption); `apps/web/src/admin/shell/TopBar.tsx` (`THEME_CYCLE` light -> dark -> system).

### Cause of finding 1
`ThemeProvider` starts from the cookie mirror ("system" when the cookie is empty) and adopts the `/me` preference
once it arrives. The test clicked the theme toggle as soon as the settings page rendered, without waiting for that
adoption, so it depended on `/me` resolving first. The banner's extra request (answered 404 by the test's fetch
router) moved `/me` later; a click that lands before adoption cycles system -> light, hence `themeMode: 'light'`.
This is an ordering race in the test, present before E10. In the product, a toggle before `/me` arrives is
overwritten by the one-time adoption; that is existing `ThemeProvider` behaviour, outside E10, and `AppShell` is
frozen, so it is not changed here.

### Changes
- Finding 1:
  - `apps/web/src/admin/shell/persistence.test.tsx`: both toggle tests wait for the `/me` adoption
    (`data-theme-mode="light"`) before clicking; the fetch router answers `/admin/system-alerts/active` with
    `200 { alerts: [] }`.
  - `apps/web/src/admin/shell/AppShell.test.tsx` and `apps/web/src/admin/pages/preAuthWiring.test.tsx`: the same
    route, so App-level tests are deterministic and no longer print the banner's load error.
- Finding 2: `apps/api/src/services/system-alerts.ts` - the `raise` comment now states that READ COMMITTED does not
  stop two concurrent raises from both inserting, and that the one-active-row rule rests on the monitor (one `down`
  per cooldown, reports in sequence); `resolve` clears every active row of a kind.
- Finding 3: new test "hides a showing banner when a later refresh fails" (`SystemAlertBanner.test.tsx`); with
  `setAlerts([])` removed from the `catch` it fails, with it restored it passes.
- Finding 4: `apps/api/tests/integration/system-alerts.test.ts` deletes its session user (and the user's refresh
  tokens and audit rows, which do not cascade) in `afterAll`.
- Finding 5: `SystemAlertBanner.tsx` appends "Last successful send" only to `email-delivery` alerts
  (`EMAIL_DELIVERY_ALERT_KIND`); other kinds show their message as it is. New test "shows the message of another
  alert kind as it is, without the email suffix" failed first (`textContent` carried the suffix), then passed.

### Checks
- `npx vitest run src/admin/shell/persistence.test.tsx -t "toggling dark mode"` (apps/web) -> passed 5 of 5 runs
- `npx vitest run src/admin/shell/SystemAlertBanner.test.tsx` -> `Tests 12 passed (12)`
- `pnpm --filter @modular-house/web test:run`, three runs -> each `Test Files 80 passed (80)`,
  `Tests 708 passed (708)`; `[SystemAlertBanner] Failed` lines in the output: 0
- `npx vitest run tests/integration/system-alerts.test.ts` (apps/api) -> `Tests 10 passed (10)`
- `pnpm lint` -> exit 0; `pnpm typecheck` -> exit 0

## [2026-12-22T15:10:00+00:00] - feat(api,web): persist the email outage alert and show it as an admin banner

**Outcome sought:** a Prisma model `SystemAlert` (`id`, `kind`, `state`, `message`, `raisedAt`, `resolvedAt`) with a
migration; `SystemAlertChannel`, which opens a row on `down` and resolves it on `recovered`;
`GET /admin/system-alerts/active` behind `authenticateJWT`; a dismiss-free `SystemAlertBanner` in the admin shell
that reads "Email delivery is failing. Quote notifications may not be reaching the team. Last successful send:
<time>.", with `role="alert"`, the admin theme tokens and no technical error text.
**Sources:** plan.md, section "4. Alerting" ("Channels", "Admin panel"); implementation-script.md, owner input
"Migration approval" (yes, 2026-12-21) and "Decisions already made", items 1, 2 and 6;
`apps/web/src/admin/shell/AppShell.tsx` and `TopBar.tsx`; `apps/web/src/App.tsx` (`AdminShell`).

### Red
- API test: `apps/api/tests/integration/system-alerts.test.ts` (new, 10 tests)
  - Failure seen: `TypeError: Cannot read properties of undefined (reading 'deleteMany')` (10 failed; the Prisma
    client had no `systemAlert` model)
- Web test: `apps/web/src/admin/shell/SystemAlertBanner.test.tsx` (new, 10 tests)
  - Failure seen: `Error: Failed to resolve import "./SystemAlertBanner.js" from
    "src/admin/shell/SystemAlertBanner.test.tsx". Does the file exist?`

### Green
- Files changed:
  - `apps/api/prisma/schema.prisma`: enum `SystemAlertState` (`active`, `resolved`) and model `SystemAlert`
    (table `system_alerts`, index on `kind, state`)
  - `apps/api/prisma/migrations/20261222120000_add_system_alerts/migration.sql` (new; additive only). Generated
    with `prisma migrate diff --from-schema-datasource --to-schema-datamodel --script` against the local database,
    because `prisma migrate dev` refuses to run in a non-interactive shell
  - `apps/api/src/services/system-alerts.ts` (new: `SystemAlertsService` with `raise`, `resolve`, `listActive`;
    at most one active row per kind)
  - `apps/api/src/services/email-health/system-alert-channel.ts` (new: `SystemAlertChannel`, `SystemAlertStore`,
    `EMAIL_DELIVERY_ALERT_KIND`, `EMAIL_DELIVERY_ALERT_MESSAGE`)
  - `apps/api/src/services/email-health/configured-channels.ts` (registers `SystemAlertChannel`, always on) and
    `index.ts` (exports)
  - `apps/api/src/routes/admin/system-alerts.ts` (new: `GET /active` behind `authenticateJWT`) and
    `apps/api/src/app.ts` (mounted at `/admin/system-alerts`)
  - `apps/web/src/admin/shell/SystemAlertBanner.tsx` (new: banner and `loadActiveSystemAlerts`, which validates
    the response with a type guard)
  - `apps/web/src/App.tsx`: `AdminShell` renders `<SystemAlertBanner />` as the first child of `AppShell`
  - `apps/api/src/services/email-health/__tests__/webhook-alert-channel.test.ts`: the registration tests now
    expect the always-on `system-alert` channel
  - the two test files above; `specs/014-info-page/email-delivery/tasks.md` (E10 ticked)
- Passing runs:
  - `npx vitest run tests/integration/system-alerts.test.ts src/services/email-health` (apps/api) ->
    `Tests 42 passed (42)`
  - `npx vitest run src/admin/shell/SystemAlertBanner.test.tsx` (apps/web) -> `Tests 10 passed (10)`

### Checks
- Migration: `DATABASE_URL=...localhost:5434/modular_house_dev npx prisma migrate deploy` -> "All migrations have
  been successfully applied."; `prisma migrate status` -> "Database schema is up to date!"
- `pnpm lint` -> exit 0 (api, web, ui); `pnpm typecheck` -> exit 0 (api, web, ui);
  `npx tsc --noEmit -p tsconfig.test.json` (apps/api) -> no errors
- `npx vitest run` (apps/api) -> `Test Files 72 passed (72)`, `Tests 659 passed (659)` (includes the E09 nit fixes)
- `pnpm --filter @modular-house/web test:run` -> `Test Files 80 passed (80)`, `Tests 706 passed (706)`

### Deviations
- `SystemAlert` has an extra nullable column, `lastSuccessAt` (`last_success_at`). The banner must show the last
  successful send, and that time is only in the event that raised the alert; it is not otherwise stored. `state` is
  a Prisma enum rather than free text.
- The banner is rendered by `AdminShell` in `App.tsx`, as the first child of the shell's content region, instead
  of inside `AppShell.tsx` or `TopBar.tsx`. `AppShell` is documented as frozen (Phase 1), so the shell is extended
  by composition, without changing it (Open-Closed).
- The stored message is the first two sentences; the banner appends "Last successful send: <time>." from
  `lastSuccessAt` (formatted `en-IE`, medium date and short time), or "not recorded" when it is null.
- The banner refreshes every 60 seconds (`SYSTEM_ALERT_POLL_INTERVAL_MS`), so it appears and clears without a
  reload. A failed load renders nothing and writes one `console.error` entry.
- The endpoint needs a valid admin token only, not a specific permission, because every admin should see the
  outage.
- `degraded` writes no row; only a confirmed `down` reaches the admins.
- The service keeps one active row per kind in application code (find, then create, in one transaction). Prisma
  5 cannot express a partial unique index, and the monitor raises `down` at most once per cooldown.
- The E09 review nits are fixed in this commit (see `E09-webhook-channel/change-log.md`).

### Open for the owner
- After deploy, the migration runs through CI (`pnpm db:migrate:deploy`); no manual step is needed.
