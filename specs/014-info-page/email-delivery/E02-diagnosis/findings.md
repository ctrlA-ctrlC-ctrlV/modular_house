# Findings: E02 Diagnosis of the email delivery outage

> Status: confirmed by the owner on 2026-12-21 (tasks.md, E02 "Done when").
> Sources: plan.md, sections "1. Evidence to collect" and "2. Causes found in the code"; the E01 report run
> by the owner against production; the owner's account of the password change; local SMTP verification.

## Verdict

**Cause C, made silent and lasting by cause A.**

- **C (outside the code):** the SMTP account password for `mail.modularhouse.ie` was changed by the owner,
  but the `MAIL_PASS` GitHub Actions secret, from which the CD pipeline writes the server's `.env`, was not
  updated. The provider rejected the old password with `535 5.7.8 authentication failed`.
- **A (code defect):** after the API container restarted with the stale password, the boot-time
  `transporter.verify()` failed once and was never retried. Every later quote notification was skipped with
  `attempts: 0` and reason `SMTP connection not available`, which left only a warning in the logs.

Causes B and D are present in the code (plan section 2) but did not contribute to this outage. Admin 2FA and
password-reset email were affected by the same credential fault.

## Outage window

- Last successful internal notification: 2026-11-07 (E01 report, per-day table).
- First failure: 2026-11-17T10:21:54.621Z, submission `a6ba6a40-3a82-487b-8aa6-c0ac414f2b8e`, cause C,
  3 attempts, `Invalid login: 535 5.7.8 Error: authentication failed: (reason unavailable)`.
- First cause-A failure: 2026-11-22T20:39:10.020Z. A container restart therefore occurred between
  2026-11-17 and 2026-11-22.
- Last failure in the report: 2026-12-21T09:16:08.132Z.
- Restored: 2026-12-21, when the owner updated the GitHub secrets and re-ran the CD pipeline. The redeploy
  also restarted the container, clearing the cached cause-A state. The owner confirmed that the live site
  sends email again.

## Counts (E01 report, production, `--since 2026-10-01`)

| Status | Count |
|---|---|
| Total submissions | 21 |
| Internal notification sent | 12 |
| Internal notification failed | 9 (cause C: 1, cause A: 8) |
| Not sent / missing log / invalid log | 0 / 0 / 0 |

No submission lost its email log, so every enquiry was stored. Only the team notification for 9 submissions
was not delivered. Those submissions are the input to E13. The ids are in the owner's local report output and
the admin panel, not in this repository.

## Log lines

Not collected. The E01 report records the provider response for the cause-C failure, and the 8 cause-A
reasons are the value written when the boot verify had failed. The API container logs for 2026-11-17 to
2026-11-22 would confirm the restart time but would not change the verdict.

## `test-email.ts`

Not run. In its place:

- Production: after the redeploy, the owner confirmed that email works on the live site.
- Local (2026-12-21): `transporter.verify()` with the local `apps/api/.env` failed with
  `EAUTH 535 5.7.8` before the local password was updated, and returned OK afterwards. No email was sent.

## Follow-up

- Phase 2 (E03 to E06) fixes cause A, so a failed boot verify no longer stops email until the next restart,
  and fixes causes B and D.
- Phase 3 adds alerting, so a future credential fault is reported within minutes instead of weeks.
- Process: rotating the SMTP password must include updating the `MAIL_PASS` GitHub secret and re-running the
  CD pipeline (to be recorded in the E14 runbook).
- E13: follow up the 9 affected submissions.
- Local configuration: `apps/api/src/config/env.ts` (lines 11 to 15) loads the first `.env` that exists, in
  this order: `apps/.env` (commented as the repository root, but the path resolves to `apps/`),
  `<cwd>/.env`, then `<cwd>/../../.env`. Started from `apps/api`, the API therefore reads `apps/api/.env`, and
  falls back to the repository-root `.env` only when that file is missing. `dotenv` does not override
  variables already set in the process environment. Both local files now name `mail.modularhouse.ie`.
- Owner input "SMTP provider and limits" is deferred to E14: the verdict above does not depend on the
  provider's sending limits, and the E14 runbook needs them.
