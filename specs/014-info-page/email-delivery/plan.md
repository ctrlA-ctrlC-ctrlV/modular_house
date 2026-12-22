# Plan: email delivery outage (diagnosis, fix and admin alerting)

> Logged on 2026-12-21 under `specs/014-info-page/email-delivery/`. Owner's report: "I highly suspect
> the email is not working for a while."
> Companion files: `tasks.md` (the worklist) and `implementation-script.md` (how a session runs it).

## Summary

Outbound email (quote notifications to the team, customer confirmations, admin 2FA codes and password
reset links) goes through one SMTP transport in `apps/api/src/services/mailer.ts` (`MailerService`,
Nodemailer, pooled). The owner suspects mail has not been sent for some time. Reading the code found one
defect that can stop all quote email without anyone noticing, a second that hides failed admin email from
the user, and no alerting of any kind. This plan confirms the cause from production evidence, fixes the
defects, and adds alerting that still works while SMTP is down.

## 1. Evidence to collect (read only)

1. `submissions.email_log` (Prisma `Submission.emailLog`, JSON, `EmailLog` in
   `apps/api/src/types/submission.ts`): the `internal.status` and `internal.reason` of each submission over
   time. The first `failure` dates the outage.
   - `reason = "SMTP connection not available"` with `attempts: 0`: the send was skipped because the
     boot-time check had failed (cause A).
   - Any other reason (for example `535` authentication, a TLS error, `ETIMEDOUT`): a provider or
     credential fault (cause C).
   - `email_log` is null: the background `processSubmission` call failed before it could write the log
     (`apps/api/src/routes/submissions.ts`, around line 126).
2. Production API container logs: look for `SMTP connection verification failed - email sending will not
   work` near each deploy or restart, and for `Email send failed` entries.
3. A live test send with `apps/api/scripts/test-email.ts`, run by the owner on the server.

## 2. Causes found in the code

- **A. A failed check at boot is never retried.** The `MailerService` constructor runs `transporter.verify()`
  once. If that fails (the network is not up yet when the container starts, a DNS error, a short provider
  outage), `isReady` stays `false` until the process restarts. `SubmissionsService.sendInternalNotification`
  and `sendCustomerConfirmation` call `ensureReady()`, which only reads the cached result, so every quote
  email is skipped with `attempts: 0`. The only trace is a warning in the logs.
- **B. Failed sends never throw.** `sendEmail` returns `{ success: false }` and does not throw. The E-MAILFAIL
  `try/catch` blocks in `apps/api/src/routes/admin/auth.ts` (OTP resend, password reset) and
  `apps/api/src/services/auth.ts` (OTP issue) therefore never run. The user is told a code or link was sent,
  the code or token is not revoked, and the audit log records an email that was never sent.
- **C. Outside the code (checked with the evidence above):** a `MAIL_PASS` app password that expired or was
  rotated, a `MAIL_FROM_EMAIL` sender that is no longer verified with the provider, or SPF or DKIM changes.
- **D. A new mailer per request.** The auth routes and `AuthService` call `new MailerService()` for every 2FA
  or reset email. Each call opens a pool that is never closed and runs another `verify()`. This leaks
  sockets and can hit the provider's rate limit.

## 3. Fix (Open-Closed: extend, keep existing contracts)

- `MailTransportHealth` (new): owns the transport's readiness. It verifies on demand, caches the result for
  a short time (TTL), verifies again on a timer and after a failed send, and reports changes in state to
  listeners.
- `MailerService` hands readiness to it. `ensureReady()` keeps its signature but verifies again when the
  cached state is "down".
- `sendEmailOrThrow` (new method) throws `EmailDeliveryError`. `sendEmail` keeps returning `EmailResult`, so
  the submission pipeline is unchanged.
- The auth routes and `AuthService` get the shared mailer singleton (injected) and use `sendEmailOrThrow`, so
  E-MAILFAIL works as `specs/012-panel-phase-1/plan.md` section 4.2 specifies.

## 4. Alerting (when email stops working in future)

- The **`EmailHealthAlertChannel`** interface (`notify(event): Promise<void>`) receives each `EmailHealthEvent`
  (`degraded`, `down`, `recovered`). New channels are added as new classes, and the monitor does not change.
- **`EmailHealthMonitor`** follows mailer results and transport state. It raises `down` after N failed sends
  in a row or a failed periodic check, waits a cooldown before repeating, and raises `recovered` when mail
  works again.
- **Channels:**
  - a structured `logger.error` event (always on);
  - an HTTP webhook (`ALERT_WEBHOOK_URL`, optional), which suits Slack, ntfy or Pushover and uses Node's
    built-in `fetch`;
  - a persisted `system_alert` row that the admin panel shows as a banner. This needs a migration and the
    owner's approval.
- **Email is never used to report an email outage.**
- **`GET /health/email`** (needs a token or an admin JWT) reports the state, the last successful send, the
  number of failures in a row and the last error. An external uptime checker can poll it.
- **Admin panel:** an "Email delivery" banner in the shell while mail is down, and an API action to resend the
  emails for a submission.

## 5. Recovery and rollout

- A read-only report script lists the submissions whose internal email failed during the outage, so the team
  can follow up with those customers.
- The fix is deployed through CI only. `docker-compose.prod.yml` is never run or edited without the owner's
  explicit approval. After deploying, check `/health/email` and send one real test enquiry.

## 6. Open before work starts

- Which SMTP provider is used in production, and its sending limits.
- The alert channel (Slack, ntfy, Pushover or other) and its webhook URL.
- Approval for the `system_alert` migration, or a decision to keep alert state in memory only.
- Whether resending covers customer confirmations or only internal notifications.
