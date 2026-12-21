# Change log: E13 Follow-up list for the outage window

## [2026-12-21T17:00:00+00:00] - docs(email-delivery): record the e13 outage follow-up approach

**Outcome sought:** `E13-outage-follow-up/follow-up.md` holds the command run (`email-outage-report.ts --since
<outage start>`), the number of affected submissions, and how the owner chose to handle them (E12 resend or
manual contact). Customer personal data is not committed: the list itself stays on the server or in the admin
panel.
**Sources:** `E02-diagnosis/findings.md`, sections "Outage window", "Counts" and "Follow-up";
`apps/api/scripts/email-outage-report.ts` (usage header); plan.md, section "5. Recovery and rollout";
`implementation-script.md`, owner input "Resend scope".

### Red
- Not applicable ("Tests first: none (records only)").

### Green
- Files changed: `specs/014-info-page/email-delivery/E13-outage-follow-up/follow-up.md` (new: report run,
  counts, chosen approach with reasons, steps for the team, sign-off), `specs/014-info-page/email-delivery/tasks.md`
  (E13 ticked, with a note), this change log.

### Checks
- `grep -nE "@[a-z0-9-]+\.[a-z]|[0-9a-f]{8}-[0-9a-f]{4}-" E13-outage-follow-up/follow-up.md` -> no matches
  (no email addresses or submission ids committed).
- Owner sign-off, 2026-12-21: manual contact; the E02 report run is accepted.

### Deviations
- The recorded command is the E02 run, `--since 2026-10-01`, not a new run with `--since 2026-11-17` (the
  outage start). Owner decision: the earlier run covers the whole window, and all 9 failures fall on or after
  2026-11-17, so a new run would list the same submissions.
- Phase 4 was started before Phase 3 (E07 to E12). E13 depends only on E02. E14 is held until Phase 3 is
  built, because its runbook and checklist describe the alerts, `/health/email` and the resend endpoint
  (owner decision, 2026-12-21).

### Open for the owner
- The team contacts the 9 customers (steps in `follow-up.md`); progress is tracked outside the repository.
