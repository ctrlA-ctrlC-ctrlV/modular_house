# Follow-up: E13 Enquiries affected by the email delivery outage

> Status: approach signed off by the owner on 2026-12-21 (tasks.md, E13 "Done when").
> Sources: `E02-diagnosis/findings.md` (outage window, counts, verdict); the E01 report script
> `apps/api/scripts/email-outage-report.ts`; plan.md, section "5. Recovery and rollout".

## Scope

During the outage (2026-11-17 to 2026-12-21) every enquiry was stored, but the internal notification to the
team was not delivered for some of them. Customers who sent those enquiries got no reply from the team. This
record covers how those customers are followed up. It does not include customer personal data: the
submission ids stay in the owner's local report output, and names and contact details stay in the production
database. They are read only through the authenticated CSV export described below.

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

All 9 enquiries are stored with their full contents in the production database. The current admin web app has
no Submissions page, so they are read through the API's CSV export (see "Steps for the team"). No
customer confirmation is involved: the resend scope is internal notifications only (owner input "Resend
scope" in `implementation-script.md`).

## Approach chosen: manual contact

The team contacts each of the 9 customers directly, using the enquiry details from the CSV export.

Reasons:

- **Speed.** Some customers have waited up to five weeks. Contacting them directly can start today. E12
  (resend) belongs to Phase 3, which has not been built yet.
- **Resending adds nothing here.** A resend from E12 delivers the internal notification to the team inbox.
  The CSV export gives the team the same details, so a resend would not reach the customer or tell
  the team anything new.
- **No extra load or risk.** No bulk sending runs against the newly restored SMTP account, and no message is
  sent from tooling that is not yet released.

E12 is still useful for future single failures that alerting (Phase 3) reports. It is not needed for this
outage.

## Steps for the team

1. Sign in to the admin web app (`https://modularhouse.ie/admin`) with an account whose role has the
   `submissions:export` permission, and complete the emailed verification code.
2. Download the export (`GET /admin/submissions/export.csv`, defined in
   `apps/api/src/routes/admin/submissions.ts`) in one of two ways.

   **Once `bc27e18` is deployed:** select "Submissions" in the sidebar, then "Export CSV". The browser saves
   `submissions-YYYY-MM-DD.csv` to its downloads folder, outside the repository.

   **Until then, by hand:**
   - The access token exists only after sign-in and the verification code. Before then,
     `GET /api/admin/auth/me` and `POST /api/admin/auth/refresh` return 401, which is expected and carries no
     header to copy.
   - Once the Analytics page has loaded, open the browser developer tools, select the Network tab and reload
     the page. Click a request whose name starts with `overview` or `realtime` (path
     `/api/admin/analytics/...`), open its Headers panel, and under "Request Headers" copy the value of
     `authorization` after `Bearer `.
   - The token is short-lived, so use it straight away. Do not call `/api/admin/auth/refresh` by hand: the
     server rotates the refresh cookie on each use.

   ```
   curl -fsS -H "Authorization: Bearer <token>" -o "$HOME/submissions.csv" https://modularhouse.ie/api/admin/submissions/export.csv
   ```

   The output path is outside the repository on purpose, so the file can never land in the working tree.

   Either way, the file holds every submission, with the columns `ID`, `Created At`, `First Name`,
   `Last Name`, `Email`, `Phone`, `Product` and `Message`, among others.
3. Match the `ID` column to the 9 failed ids in the owner's local report output (the `failed` array in the
   JSON summary). Keep only those 9 rows.
4. Contact each customer through the details in the enquiry. Apologise for the delay and answer the request.
5. Track progress outside this repository (for example, in the team's CRM or a private sheet). Do not commit
   names, addresses or ids.
6. Delete the downloaded CSV (`submissions-YYYY-MM-DD.csv` or `$HOME/submissions.csv`) and any copies after
   the follow-up. The file holds customer personal data
   for every submission, not only the 9. Do not email or share it.

## Sign-off

- Approach: manual contact. Signed off by the owner on 2026-12-21. Reconfirmed on 2026-12-21 after review
  found that the admin web app has no Submissions page. The retrieval route is the authenticated CSV export.
- Report run: the E02 run (`--since 2026-10-01`) is accepted as the record. Signed off by the owner on
  2026-12-21.
