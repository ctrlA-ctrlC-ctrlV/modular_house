# Follow-up: E13 Enquiries affected by the email delivery outage

> Status: approach signed off by the owner on 2026-12-21 (tasks.md, E13 "Done when").
> Sources: `E02-diagnosis/findings.md` (outage window, counts, verdict); the E01 report script
> `apps/api/scripts/email-outage-report.ts`; plan.md, section "5. Recovery and rollout".

## Scope

During the outage (2026-11-17 to 2026-12-21) every enquiry was stored, but the internal notification to the
team was not delivered for some of them. Customers who sent those enquiries got no reply from the team. This
record covers how those customers are followed up. It does not include customer personal data: the
submission ids, names and contact details stay in the admin panel and in the owner's local report output.

## Report run

The owner ran the E01 report against production on 2026-12-21, as recorded in E02:

```
cd apps/api
pnpm tsx scripts/email-outage-report.ts --since 2026-10-01
```

This run is used instead of a fresh run with `--since 2026-11-17` (owner decision, 2026-12-21). It starts
before the outage and therefore covers the whole window. The last successful notification before the outage
was on 2026-11-07, and the first failure was on 2026-11-17, so all failures fall on or after the outage
start. A run with `--since 2026-11-17` would list the same failed submissions.

## Affected submissions

| Measure | Value |
|---|---|
| Window | 2026-11-17T10:21:54Z (first failure) to 2026-12-21T09:16:08Z (last failure) |
| Internal notification failed | 9 (cause C: 1, cause A: 8) |
| Enquiry lost (missing or invalid email log) | 0 |

All 9 enquiries are stored with their full contents and can be opened in the admin panel (Submissions). No
customer confirmation is involved: the resend scope is internal notifications only (owner input "Resend
scope" in `implementation-script.md`).

## Approach chosen: manual contact

The team contacts each of the 9 customers directly, using the enquiry details in the admin panel.

Reasons:

- **Speed.** Some customers have waited up to five weeks. Contacting them directly can start today. E12
  (resend) belongs to Phase 3, which has not been built yet.
- **Resending adds nothing here.** A resend from E12 delivers the internal notification to the team inbox.
  The team already has the same details in the admin panel, so a resend would not reach the customer or tell
  the team anything new.
- **No extra load or risk.** No bulk sending runs against the newly restored SMTP account, and no message is
  sent from tooling that is not yet released.

E12 is still useful for future single failures that alerting (Phase 3) reports. It is not needed for this
outage.

## Steps for the team

1. In the admin panel, open Submissions and filter to the dates 2026-11-17 to 2026-12-21.
2. Match the list to the 9 failed ids in the owner's local report output (the `failed` array in the JSON
   summary).
3. Contact each customer through the details in the enquiry. Apologise for the delay and answer the request.
4. Track progress outside this repository (for example, in the team's CRM or a private sheet). Do not commit
   names, addresses or ids.

## Sign-off

- Approach: manual contact. Signed off by the owner on 2026-12-21.
- Report run: the E02 run (`--since 2026-10-01`) is accepted as the record. Signed off by the owner on
  2026-12-21.
