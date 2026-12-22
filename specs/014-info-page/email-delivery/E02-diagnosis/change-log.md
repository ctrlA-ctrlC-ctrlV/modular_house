# Change log: E02 Diagnosis findings (owner run)

## [2026-12-21T15:00:00+00:00] - docs(email-delivery): correct the e02 findings after review

**Outcome sought:** review findings 1 to 3 (nits) in `review-log.md`.
**Sources:** `E02-diagnosis/review-log.md`, findings; `apps/api/src/config/env.ts`, lines 11 to 15.

### Red
- Not applicable (records only).

### Green
- Files changed: `findings.md` (removed the stale claim that the root `.env` names `mail.sdeal.ie`; the owner
  had already corrected it to `mail.modularhouse.ie`; described the `.env` lookup order precisely; recorded
  that "SMTP provider and limits" is deferred to E14 because the verdict does not depend on it), this change
  log (removed the same stale claim).

### Checks
- `grep -E "^MAIL_HOST=" .env` (repository root) -> `mail.modularhouse.ie`

### Deviations
- none

### Open for the owner
- "SMTP provider and limits" in `implementation-script.md` is still blank; needed by E14.

## [2026-12-21T13:00:00+00:00] - docs(email-delivery): record the email outage diagnosis findings

**Outcome sought:** `E02-diagnosis/findings.md`. It records the start date of the outage, the counts by
status, the matching log lines (with secrets and customer emails removed), the result of `test-email.ts`, and
a verdict naming one or more of causes A to D, with the evidence for each.
**Sources:** plan.md, sections "1. Evidence to collect" and "2. Causes found in the code"; the E01 report run
by the owner against production (`--since 2026-10-01`, output kept on the owner's machine); the owner's
account of the SMTP password change and the GitHub secret update; local `transporter.verify()` runs.

### Red
- Not applicable ("Tests first: none (records only)").

### Green
- Files changed: `specs/014-info-page/email-delivery/E02-diagnosis/findings.md` (new: verdict, outage
  window, counts, evidence gaps, follow-up), `specs/014-info-page/email-delivery/tasks.md` (E02 ticked, with a
  note), this change log.

### Checks
- Local SMTP login check (nodemailer `verify()`, no message sent; credentials not printed), run in `apps/api`
  with `apps/api/.env`: before the local password update -> `EAUTH 535 5.7.8 Error: authentication failed`;
  after -> `VERIFY OK`.
- Owner: after updating the GitHub secrets and re-running the CD pipeline, the live site sends email again.
- Owner confirmed the findings on 2026-12-21.

### Deviations
- API container log lines were not collected. The verdict rests on the E01 report (the cause-C provider
  response and the cause-A skip reason) and the owner's account; the logs would only date the restart
  between 2026-11-17 and 2026-11-22.
- `test-email.ts` was not run. The owner's live-site confirmation (production) and the local `verify()`
  check stand in for it.

### Open for the owner
- Owner input "SMTP provider and limits" in `implementation-script.md` is still blank; the E14 runbook needs
  it.
