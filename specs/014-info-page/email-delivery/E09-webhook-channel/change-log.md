# Change log: E09 Webhook alert channel

## [2026-12-22T15:10:00+00:00] - review nits, committed with E10 (`feat(api,web): persist the email outage alert and show it as an admin banner`)

**Outcome sought:** address findings 1 to 4 of `review-log.md` (PASS-WITH-NITS).
**Sources:** `E09-webhook-channel/review-log.md`.

### Changes
- Finding 1 (format selection untested): new test "gives the registered webhook channel the formatter of the
  configured format" stubs the global `fetch` (`vi.stubGlobal`), sends through the channel that
  `createConfiguredAlertChannels` registers for `ntfy`, and asserts the `text/plain` content type and the `Title`
  header.
- Finding 2 (`as` cast in the type guard): `isAlertWebhookFormat` now uses
  `ALERT_WEBHOOK_FORMATS.some((format) => format === value)`.
- Finding 3 (env validation untested): new `apps/api/src/config/__tests__/env-alerts.test.ts` (6 tests, using
  `vi.stubEnv`, `vi.resetModules` and a dynamic import): an empty URL, an https URL, an `ftp:` URL, a non-URL and
  an unknown format, with each rejection checked for not containing the value, and `' NTFY '` normalised to
  `ntfy`.
- Finding 4 (`env.ts` imported a service module): `AlertWebhookFormat`, `ALERT_WEBHOOK_FORMATS` and
  `isAlertWebhookFormat` moved to the import-free `email-health/alert-webhook-format.ts`, whose header states that
  it must stay import-free. `env.ts`, the formatters, `configured-channels.ts` and `index.ts` import it from there.

### Checks
- `npx vitest run src/config src/services/email-health tests/integration/system-alerts.test.ts` (apps/api) ->
  `Tests 49 passed (49)`; lint, typecheck and the test typecheck exit 0; the full API suite passes (659).

### Deviations
- The fixes share E10's commit, because `configured-channels.ts`, `index.ts` and the webhook test change for both
  tasks.

## [2026-12-22T13:20:00+00:00] - feat(api): post email health alerts to a webhook with an ntfy formatter

**Outcome sought:** `webhook-alert-channel.ts` exports `WebhookAlertChannel`. It sends a JSON `POST` to
`ALERT_WEBHOOK_URL` using the built-in `fetch`, with a 5 second `AbortSignal.timeout`. The body is a `text` field
plus a structured `event`. A payload formatter can be passed in, so other providers can be added by giving a new
formatter, without changing the channel. `env.ts` gains `config.alerts` (`webhookUrl`, `failureThreshold`,
`cooldownMs`, `verifyIntervalMs`), all optional, and both `.env.example` files document them. The channel is
registered only when `webhookUrl` is set.
**Sources:** plan.md, section "4. Alerting"; implementation-script.md, owner input "Alert channel" (ntfy, with an
ntfy payload formatter) and "Decisions already made", items 1, 3 and 6; `apps/api/src/config/env.ts`.

### Red
- Test: `apps/api/src/services/email-health/__tests__/webhook-alert-channel.test.ts` (new, 11 tests)
- Failure seen: `TypeError: __vite_ssr_import_2__.WebhookAlertChannel is not a constructor` (10 failed; the
  formatter-registry and registration tests failed on the missing exports as well)

### Green
- Files changed:
  - `apps/api/src/services/email-health/webhook-payload-formatters.ts` (new: `WebhookPayloadFormatter`,
    `JsonWebhookPayloadFormatter`, `NtfyWebhookPayloadFormatter`, `WEBHOOK_PAYLOAD_FORMATTERS`,
    `AlertWebhookFormat`, `isAlertWebhookFormat`)
  - `apps/api/src/services/email-health/webhook-alert-channel.ts` (new: `WebhookAlertChannel`,
    `WebhookAlertChannelOptions`, `WebhookFetch`, `WebhookRequestInit`, `WEBHOOK_TIMEOUT_MS`)
  - `apps/api/src/services/email-health/configured-channels.ts` (registers the webhook channel when
    `webhookUrl` is set; takes `AlertChannelSettings`, default `config.alerts`)
  - `apps/api/src/services/email-health/index.ts` (exports)
  - `apps/api/src/config/env.ts` (`config.alerts.webhookUrl` from `ALERT_WEBHOOK_URL`, validated as an http(s)
    URL without quoting it in the error; `config.alerts.webhookFormat` from `ALERT_WEBHOOK_FORMAT`, `json` or
    `ntfy`, default `json`)
  - `.env.example`, `apps/api/.env.example` (document `ALERT_WEBHOOK_URL`, `ALERT_WEBHOOK_FORMAT`,
    `EMAIL_ALERT_FAILURE_THRESHOLD`, `EMAIL_ALERT_COOLDOWN_MS`; `MAIL_VERIFY_INTERVAL_MS` was already documented)
  - the test file above; `specs/014-info-page/email-delivery/tasks.md` (E09 ticked)
- Passing run: `npx vitest run src/services/email-health` -> `Tests 31 passed (31)`

### Checks
- `pnpm --filter @modular-house/api lint` -> exit 0 (after replacing the global `RequestInit` type, which the
  `no-undef` rule rejects, with `WebhookRequestInit` derived from `fetch`'s signature)
- `pnpm --filter @modular-house/api typecheck` -> exit 0; `npx tsc --noEmit -p tsconfig.test.json` -> no errors
- `npx vitest run` (in `apps/api`) -> `Test Files 70 passed (70)`, `Tests 639 passed (639)`
- No dependency or lockfile change.

### Deviations
- The default formatter (`json`) posts `{ text, event }`, which Slack accepts. ntfy does not read a `text` field:
  it publishes the raw body. The `ntfy` formatter therefore sends the same sentence as a plain-text body, with
  `Title`, `Priority` (`high` for `down`) and `Tags` headers, as the owner input asks. The tags are plain words
  (`email-health,<type>`), not emoji shortcodes.
- `config.alerts.webhookFormat` (`ALERT_WEBHOOK_FORMAT`) is added to choose the formatter, because the owner's
  channel (ntfy) cannot use the default payload.
- `failureThreshold`, `cooldownMs` and `verifyIntervalMs` were added to `config.alerts` in E08, which needed them.
- Errors name the failure class only (`Alert webhook request failed (TimeoutError)`, `Alert webhook responded
  with HTTP 500`), never the URL, because ntfy topic URLs and Slack webhook URLs are themselves credentials.
- The unused response body is cancelled to free the connection at once.
- This commit also carries the E08 review nit fixes (see `E08-health-monitor/change-log.md`): files
  `mail-transport-health.ts`, `mail-transport-health.test.ts`, `email-health-monitor.ts`,
  `email-health-monitor.test.ts`, `server.ts` and part of `env.ts`. The full-suite count above includes them
  (`Tests 642 passed (642)` after the fixes).

### Open for the owner
- **Production `.env` is rebuilt on every deploy.** `.github/workflows/cd.yml` ("Create .env file") writes the
  server's `.env` from GitHub secrets, and `docker-compose.prod.yml` loads it with `env_file: .env`. An
  `ALERT_WEBHOOK_URL` added to the server by hand would be lost on the next deploy. To enable the webhook in
  production, `cd.yml` needs `ALERT_WEBHOOK_URL` and `ALERT_WEBHOOK_FORMAT=ntfy` passed through from new
  secrets, like the `MAIL_*` lines. That is a change to the deploy workflow, outside `tasks.md`, so it is left
  for the owner to approve; E14's launch checklist will list it.
- Create the ntfy topic (a long random name on ntfy.sh) and subscribe the team's phones to it.
