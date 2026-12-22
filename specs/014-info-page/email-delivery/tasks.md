# Tasks: email delivery outage

> Worklist for `specs/014-info-page/email-delivery/plan.md`. Run it with
> `specs/014-info-page/email-delivery/implementation-script.md` (rules, logs, review, commits).
> Tick a box only when every "Done when" line is met. Add a `> note:` line under the task for any
> deviation, and record the same deviation in the task's `change-log.md`.

Task ids start with `E`. Each task has its own folder, `specs/014-info-page/email-delivery/<id>-<slug>/`,
named beside the task.

## Phase 1: diagnosis (plan section 1)

- [x] **E01. Outage report script (read only).** Folder: `E01-outage-report`.
  Sources: plan section "1. Evidence to collect"; `apps/api/src/types/submission.ts` (`EmailLog`,
  `emailLogSchema`); `apps/api/prisma/schema.prisma` (`Submission.emailLog`).
  Outcome: a pure function `summariseEmailLogs(rows)` in `apps/api/src/services/email-outage-report.ts`
  that groups submissions by day and by internal status (`success`, `failure`, `missing`), finds the
  first failure and lists the failed submission ids with their reasons. It is called by a CLI script,
  `apps/api/scripts/email-outage-report.ts`. The script only reads (`--since <ISO date>`) and prints a
  table and JSON. It never writes and never sends email.
  Tests first: `apps/api/src/services/__tests__/email-outage-report.test.ts`: all success; a run of
  "SMTP connection not available" failures with `attempts: 0` reported as cause A; a null `email_log`
  reported as `missing`; rows that do not match `emailLogSchema` reported as `invalid`, not thrown.
  Done when: the tests pass, and `pnpm --filter @modular-house/api typecheck` and `lint` pass.
  > note: also counts `not-sent` and `invalid`; non-A failures with `attempts: 0` are labelled
  > `unclassified` (C needs at least one attempt); email addresses in reasons are redacted; branch cut
  > from `014-info-page` because `main` lacks this plan. See `E01-outage-report/change-log.md`.

- [x] **E02. Diagnosis findings (owner run).** Folder: `E02-diagnosis`.
  Needs: owner input "Production evidence".
  Sources: plan sections "1. Evidence to collect" and "2. Causes found in the code".
  Outcome: `E02-diagnosis/findings.md`. It records the start date of the outage, the counts by status,
  the matching log lines (with secrets and customer emails removed), the result of `test-email.ts`, and a
  verdict naming one or more of causes A to D, with the evidence for each.
  Tests first: none (records only).
  Done when: the owner has confirmed the findings. If the cause is C, the owner fixes the credentials or
  sender on the server, and the code tasks below still go ahead.
  > note: verdict C (stale `MAIL_PASS` GitHub secret) made silent by A. Container log lines were not
  > collected and `test-email.ts` was not run; the owner's live-site check and a local `verify()` stand in.
  > See `E02-diagnosis/change-log.md`.

## Phase 2: fix (plan section 3)

- [x] **E03. Injectable transport for MailerService.** Folder: `E03-injectable-transport`.
  Sources: plan section "3. Fix"; `implementation-script.md`, "Decisions already made", items 2 and 5.
  Outcome: the `MailerService` constructor takes an optional `MailerDependencies` object
  (`transportFactory`, `clock`, `verifyTtlMs`). The defaults leave production behaviour unchanged. Tests
  can then use a fake transport instead of a real SMTP server.
  Tests first: `apps/api/src/services/__tests__/mailer.test.ts`: a fake transport receives the
  `from`, `to`, `subject` and attachments it is given; the retry runs on `ECONNRESET` and stops after 3
  attempts; a `550` error is not retried.
  Done when: the tests pass with no network access, and the existing API suite is still green.
  > note: by owner decision (2026-12-21), retries follow SMTP reply classes: 5xx is no longer retried, and
  > every 4xx is now retried (before, only 4xx with network or "temporarily" text was). `MailClock` has `sleep`.
  > See `E03-injectable-transport/change-log.md`.

- [x] **E04. MailTransportHealth re-verifies.** Folder: `E04-transport-health`. Fixes cause A.
  Sources: plan section "2. Causes", item A; plan section "3. Fix".
  Outcome: `apps/api/src/services/mail-transport-health.ts` exports `MailTransportHealth`. It holds the
  state (`unknown`, `up` or `down`), `lastVerifiedAt`, `lastError`, `consecutiveFailures` and
  `lastSuccessAt`, and has these methods:
  - `check()`, which verifies only when the cached result is older than the TTL, or right away when
    the state is `down`;
  - `recordSendResult(result)`;
  - `subscribe(listener)`.

  `MailerService.ensureReady()` and `ready` delegate to it. A periodic check (`MAIL_VERIFY_INTERVAL_MS`,
  default 300000) is started with `start()` and stopped with `stop()`. `server.ts` calls `start()` and
  stops it on shutdown, and `unref()` is used so it does not hold the process open.
  Tests first: `mail-transport-health.test.ts`:
  - a boot verify that fails, then succeeds on the next `ensureReady()` (the regression test for cause A);
  - the TTL is honoured with a fake clock;
  - `down` is reached after a failed send;
  - listeners are told about changes in state only, not every check.

  Done when: the tests pass. `SubmissionsService` still compiles without change, and its existing tests
  are green.
  > note: adds `MAIL_VERIFY_TTL_MS` (default 60000) beside the interval, both under `config.mail` (E09
  > should reuse `config.mail.verifyIntervalMs`); listeners hear state changes only, so E08 must also follow
  > send outcomes. By owner decision, a stale `up` sends at once and re-verifies in the background; a
  > recipient rejection (`RCPT TO`) does not count as a transport failure. See
  > `E04-transport-health/change-log.md`.

- [x] **E05. sendEmailOrThrow and EmailDeliveryError.** Folder: `E05-send-or-throw`. Fixes cause B.
  Sources: plan section "2. Causes", item B; `specs/012-panel-phase-1/plan.md`, section "4.2" (E-MAILFAIL).
  Outcome: `apps/api/src/services/email-delivery-error.ts` exports `EmailDeliveryError extends Error`,
  carrying `attempts`, `smtpCode?` and `cause`. `MailerService.sendEmailOrThrow(options)` returns the
  `EmailResult` when the send succeeds and throws `EmailDeliveryError` when it fails. `sendEmail` does not
  change.
  Tests first: in `mailer.test.ts`, check that the send throws with `attempts` set after the retries run
  out, that it resolves when the send succeeds, and that `sendEmail` still resolves `{ success: false }`.
  Done when: the tests pass.
  > note: by owner decision, mailer logs also drop recipient addresses and subjects (recipient domain
  > kept). See `E05-send-or-throw/change-log.md`.

- [x] **E06. Auth email uses the shared mailer and fails loudly.** Folder: `E06-auth-mailer-wiring`.
  Fixes causes B and D.
  Sources: plan section "2. Causes", items B and D; `apps/api/src/routes/admin/auth.ts` (OTP resend near
  line 312, password reset near line 397); `apps/api/src/services/auth.ts` (constructor at line 121, OTP
  send at line 261).
  Outcome: there is no `new MailerService()` outside `mailer.ts`. `AuthService` defaults to the exported
  `mailer` singleton. The routes use an injected or shared instance. All three sends use
  `sendEmailOrThrow`, so these now happen when a send fails:
  - The OTP resend returns 503 and revokes the code.
  - The password reset revokes the token, writes no audit row, and still returns the neutral 200.
  - The first OTP issue rolls back.

  Tests first: route tests with a mailer stub that fails:
  - the OTP resend gives 503, and the code is revoked;
  - the reset gives 200, the token is revoked, and there is no `PASSWORD_RESET_REQUESTED` audit row;
  - a grep-style test asserts that `new MailerService(` appears only in `mailer.ts`.

  Done when: the tests pass, and the API suite is green (`--no-file-parallelism`).
  > note: routes use the shared singleton; 14 existing test mocks gained `sendEmailOrThrow`. See
  > `E06-auth-mailer-wiring/change-log.md`.

## Phase 3: alerting (plan section 4)

- [x] **E07. Alert event model and channel interface.** Folder: `E07-alert-channel-contract`.
  Sources: plan section "4. Alerting"; `implementation-script.md`, "Decisions already made", items 1 and 3.
  Outcome: `apps/api/src/services/email-health/` contains these files:
  - `email-health.types.ts`: `EmailHealthEventType` (`degraded`, `down` or `recovered`),
    `EmailHealthEvent` (type, occurredAt, consecutiveFailures, lastError, lastSuccessAt) and the
    `EmailHealthAlertChannel` interface (`name`, `notify(event): Promise<void>`);
  - `log-alert-channel.ts`: `LogAlertChannel`, which writes one structured `logger.error` or
    `logger.info` entry with `alert: 'email-health'`;
  - `index.ts`: a barrel export.

  Tests first: `log-alert-channel.test.ts` checks the log level and fields for each event type, and
  checks that no recipient address or message body is logged.
  Done when: the tests pass.
  > note: `lastError` carries codes only (no message text); adds `email-health-message.ts` for shared alert
  > text; the logger is injected. See `E07-alert-channel-contract/change-log.md`.

- [x] **E08. EmailHealthMonitor.** Folder: `E08-health-monitor`.
  Sources: plan section "4. Alerting".
  Outcome: `email-health-monitor.ts` exports `EmailHealthMonitor`, which takes its channels, a
  threshold (`EMAIL_ALERT_FAILURE_THRESHOLD`, default 3) and a cooldown (`EMAIL_ALERT_COOLDOWN_MS`,
  default 3600000). It subscribes to `MailTransportHealth` and behaves as follows:
  - It emits `degraded` on the first failure.
  - It emits `down` once the threshold is reached or a periodic check fails.
  - It repeats `down` no more often than once per cooldown.
  - It emits `recovered` on the first success after `down`.
  - A channel that throws is logged and never stops the other channels or the send.

  The monitor is wired up in `server.ts` with the channels that are configured.
  Tests first: `email-health-monitor.test.ts`, with a fake clock and fake channels, covering:
  - the threshold;
  - the cooldown (no second `down` inside it, one after it);
  - recovery;
  - one channel that throws while another still receives the event.

  Done when: the tests pass.
  > note: follows the new `MailTransportHealth.observe()` (every outcome) and `runPeriodicCheck()` (marks
  > periodic checks); the threshold counts failed verifications as well as sends; `config.alerts` is added here
  > (E09 adds `webhookUrl`); channels are registered in `configured-channels.ts`. See
  > `E08-health-monitor/change-log.md`.

- [x] **E09. Webhook alert channel.** Folder: `E09-webhook-channel`.
  Needs: owner input "Alert channel".
  Sources: plan section "4. Alerting"; `apps/api/src/config/env.ts` (`config.mail`).
  Outcome: `webhook-alert-channel.ts` exports `WebhookAlertChannel`. It sends a JSON `POST` to
  `ALERT_WEBHOOK_URL` using the built-in `fetch`, with a 5 second `AbortSignal.timeout`. The body is a
  `text` field that Slack and ntfy accept, plus a structured `event`. A payload formatter can be passed in,
  so other providers can be added by giving a new formatter, without changing the channel. `env.ts` gains
  `config.alerts` (`webhookUrl`, `failureThreshold`, `cooldownMs`, `verifyIntervalMs`), all optional, and
  `.env.example` and `apps/api/.env.example` document them. The channel is registered only when
  `webhookUrl` is set.
  Tests first: `webhook-alert-channel.test.ts` with `fetch` stubbed (no network). Check the URL, method,
  headers and body, that a timeout or a non-2xx response rejects (the monitor already isolates it), and
  that the body never contains the SMTP password.
  Done when: the tests pass. No new dependency is added.
  > note: ntfy publishes the raw body, so an `ntfy` formatter (plain text plus `Title`/`Priority`/`Tags`
  > headers) is selected with the added `ALERT_WEBHOOK_FORMAT`; errors never quote the URL. CD rebuilds the
  > production `.env` from GitHub secrets, so enabling the webhook needs `cd.yml` changes (owner). See
  > `E09-webhook-channel/change-log.md`.

- [x] **E10. Persisted system alert and admin banner.** Folder: `E10-system-alert-banner`.
  Needs: owner input "Migration approval". If the owner declines, build `InMemoryAlertStateChannel`
  instead and skip the migration.
  Sources: plan section "4. Alerting"; `apps/web/src/admin/shell/AppShell.tsx` and `TopBar.tsx`.
  Outcome:
  - A Prisma model `SystemAlert` (`id`, `kind`, `state`, `message`, `raisedAt`, `resolvedAt`), with a
    migration.
  - `SystemAlertChannel`, which opens a row on `down` and resolves it on `recovered`.
  - `GET /admin/system-alerts/active` behind `authenticateJWT`.
  - A dismiss-free `SystemAlertBanner` in the admin shell that reads: "Email delivery is failing. Quote
    notifications may not be reaching the team. Last successful send: <time>."
  - The banner uses `role="alert"`, matches the admin theme tokens and shows no technical error text.

  Tests first: an API test (the channel opens and resolves exactly one row, and the endpoint needs
  auth); a web test (the banner renders when an alert is active and is absent when the list is empty;
  the fetch error state shows nothing and logs).
  Done when: the tests pass, and the migration applies cleanly to the local database on port 5434.
  > note: adds a nullable `lastSuccessAt` column (the banner's time) and a `SystemAlertState` enum; the banner is
  > composed by `AdminShell` in `App.tsx` (`AppShell` is frozen) and refreshes every minute. See
  > `E10-system-alert-banner/change-log.md`.

- [x] **E11. GET /health/email.** Folder: `E11-email-health-endpoint`.
  Sources: plan section "4. Alerting"; `apps/api/src/routes/health.ts`; `apps/api/src/routes/health.test.ts`.
  Outcome:
  - `GET /health/email` needs a `HEALTH_CHECK_TOKEN` bearer token, or an admin JWT.
  - It returns `{ state, lastSuccessAt, lastVerifiedAt, consecutiveFailures, lastErrorCode }`, with an
    SMTP code or error code only (no message text, host or credentials).
  - It returns 200 when the state is `up`, and 503 when it is `down` or `unknown`, so uptime checkers can
    alert on the status code.
  - It runs `check()`, which honours the TTL, so polling cannot flood the SMTP provider.
  - `GET /health` does not change.

  Tests first: `health.test.ts` cases for 401 without a token, 200 and 503 mapping, no secret fields in
  the body, and two quick calls that trigger only one verify.
  Done when: the tests pass. The token is documented in both `.env.example` files.
  > note: the endpoint uses a new `MailTransportHealth.probe()` rather than `check()`, because `check()`
  > re-verifies a `down` transport at once (E04) and would verify on every poll during an outage; `probe()`
  > verifies at most once per TTL in any state. The tests live in `health-email.test.ts` beside the new router,
  > so `health.ts` is unchanged. See `E11-email-health-endpoint/change-log.md`.

- [x] **E12. Resend emails for a submission.** Folder: `E12-resend-submission-email`.
  Needs: owner input "Resend scope".
  Sources: plan section "5. Recovery and rollout"; `apps/api/src/services/submissions.ts`
  (`processSubmission`, near line 784); `apps/api/src/routes/admin/` (submissions router).
  Outcome:
  - `POST /admin/submissions/:id/resend-email` (with `requirePermission` for submissions) runs the
    internal notification, plus the customer confirmation if the owner chooses that.
  - It writes the new `email_log` with a `resentAt` field and records an audit row.
  - It returns the new `EmailResultLog` values.
  - Sends are serialised, at most one at a time, so they cannot overload the provider.

  Tests first: a route test with a mailer stub covering success, failure, unknown id (404) and no
  permission (403).
  Done when: the tests pass.
  > note: internal notification only (owner input "Resend scope"); guarded by `submissions:export`, since the
  > seed has no submissions edit permission; failure answers 502 with the failed `EmailResultLog`. See
  > `E12-resend-submission-email/change-log.md`.

## Phase 4: recovery and release (plan section 5)

- [x] **E13. Follow-up list for the outage window.** Folder: `E13-outage-follow-up`.
  Needs: E02 complete.
  Sources: E02 `findings.md`; the E01 script.
  Outcome: `E13-outage-follow-up/follow-up.md` holds the command run (`email-outage-report.ts --since
  <outage start>`), the number of affected submissions, and how the owner chose to handle them (E12
  resend or manual contact). Customer personal data is not committed: the list itself stays on the
  server or in the admin panel.
  Tests first: none (records only).
  Done when: the owner has signed off the follow-up approach.
  > note: by owner decision, the E02 run (`--since 2026-10-01`, covering the whole window) stands in for a
  > new `--since 2026-11-17` run; approach is manual contact, with the data read through the CSV export
  > (the admin web app has no Submissions page). Done before Phase 3; E14 waits for Phase 3.
  > See `E13-outage-follow-up/change-log.md`.

- [ ] **E14. Release checks and runbook.** Folder: `E14-release-checks`.
  Sources: every task above.
  Outcome: `E14-release-checks/runbook.md` covers:
  - what each alert means;
  - how to read `/health/email`;
  - the common SMTP fixes (rotate the app password, verify the sender, check SPF and DKIM);
  - how to resend.

  `E14-release-checks/launch-checklist.md` lists the server `.env` keys to add, the uptime checker to
  configure, the post-deploy test enquiry, and the check that the webhook fires. To test the webhook,
  set `MAIL_HOST` to a bad value on staging, or ask the owner. Never do this in production.
  Tests first: none.
  Done when: all of the following pass, and the owner has the checklist:
  - the full checks in `implementation-script.md`, "Checks before finishing a phase";
  - `pnpm build`.
  > note: deferred by owner decision (2026-12-22) to the next sprint, together with the production alerting
  > setup (ntfy secrets, uptime checker, `cd.yml` env entries). The owner steps are archived in
  > `E14-release-checks/alerting-setup-notes.md`.
