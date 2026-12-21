# Review log: E13 Follow-up list for the outage window

## 2026-12-21 - E13 (baseline: a928ad2, reviewed: 9e75457)

E13 - FAIL - the facts, counts, sign-off and data hygiene are correct, but the follow-up steps send the team to
an admin panel "Submissions" view that does not exist, so the record cannot be followed as written.

**Done when, line by line:**
- [x] The owner has signed off the follow-up approach - `follow-up.md`, section "Sign-off": manual contact,
  signed off 2026-12-21; matches the owner decision recorded in the coder's session on 2026-12-21. The
  sign-off was given on the premise that the 9 enquiries are visible in the admin panel; see finding 1.

**Outcome, element by element:**
- [x] Command run recorded - `follow-up.md`, section "Report run": `pnpm tsx scripts/email-outage-report.ts
  --since 2026-10-01`. The Outcome asks for `--since <outage start>`; the substitution is an owner decision
  (2026-12-21), recorded as a deviation in `change-log.md` and in the `tasks.md` note. The reasoning holds:
  `E02-diagnosis/findings.md` line 23 puts the last success on 2026-11-07 and line 24 the first failure on
  2026-11-17, so a run from 2026-11-17 lists the same 9 failures.
- [x] Number of affected submissions - `follow-up.md`, section "Affected submissions": 9 (cause C: 1,
  cause A: 8), 0 lost; agrees with `findings.md` lines 33-44 (21 total, 12 sent, 9 failed, 0/0/0 not sent,
  missing or invalid).
- [x] How the owner chose to handle them - `follow-up.md`, section "Approach chosen: manual contact", with
  reasons. Resend scope "internal notification only" agrees with `implementation-script.md` line 40.
- [x] No customer personal data committed - see the secrets audit below; no names, addresses, phone numbers
  or submission ids appear in the diff.

**Facts checked against `E02-diagnosis/findings.md`:** window 2026-11-17T10:21:54Z to 2026-12-21T09:16:08Z
(findings lines 24 and 28, milliseconds dropped); last success 2026-11-07 (line 23); counts and causes as
above; ids held in the owner's local report output, not the repository (lines 42-44). All agree.

**Re-run by the reviewer:** not applicable. E13 is records only ("Tests first: none (records only)"), so there
are no tests to re-run and no change to revert. The audits below were run instead.

**Typing audit:** `git diff a928ad2 9e75457 | grep -nE "\bany\b|as unknown as|@ts-(ignore|expect-error)"` ->
no matches. `any` found: none. `unknown` uses: none (no code in the diff).

**Secrets audit:** `git diff a928ad2 9e75457 | grep -niE "MAIL_PASS|password|webhook_url|@[a-z0-9-]+\.[a-z]"`
-> no matches. Additional check for submission ids,
`git diff a928ad2 9e75457 | grep -nE "[0-9a-f]{8}-[0-9a-f]{4}-"` -> no matches. Credentials, recipient
addresses or message bodies in logs, health output or alert payloads: none. `new MailerService(` in
non-test source: only `apps/api/src/services/mailer.ts:653` (unchanged by this commit).

**Diff audit:** `git diff --name-only a928ad2 9e75457` lists 3 files
(`E13-outage-follow-up/change-log.md`, `E13-outage-follow-up/follow-up.md`, `tasks.md`); each is named in the
change log: yes. Dependency or lockfile changes: none. Commit message
`docs(email-delivery): record the e13 outage follow-up approach` is one line (62 characters), lower case, no
full stop, no body or trailer: complies with the commit rule.

**Findings:**
1. `E13-outage-follow-up/follow-up.md` lines 12, 36, 42, 49 and 59-60 (sections "Scope", "Affected submissions",
   "Approach chosen", and "Steps for
   the team", steps 1-2), severity: blocking. The record states that the 9 enquiries "can be opened in the
   admin panel (Submissions)" and tells the team to "open Submissions and filter to the dates". The current
   admin SPA has no Submissions view: `apps/web/src/App.tsx` lines 456-480 route only login, two-factor,
   forgot and reset password, settings and analytics, and `apps/web/src/admin/shell/Sidebar.tsx` lines 89-98
   offers Analytics as the only entry (the legacy admin was removed; see
   `apps/web/src/admin/__tests__/no-legacy.test.tsx`). The API list endpoint
   (`apps/api/src/routes/admin/submissions.ts` lines 11-14) takes only `page` and `limit`, so no date filter
   exists either. The E01 report prints ids only, not contact details (`apps/api/scripts/email-outage-report.ts`
   lines 52-56), so the team has no documented way to reach the customers. Fix asked for: replace the
   admin-panel wording and steps 1-2 with a retrieval path that exists, for example an authenticated request
   to `GET /admin/submissions/export.csv` (permission `submissions:export`; columns include ID, Created At,
   First Name, Last Name, Email, Phone, per `apps/api/src/services/submissionsExport.ts` lines 46-62), matched
   locally to the 9 failed ids, with a note that the downloaded CSV holds personal data and must stay out of
   the repository and be deleted after use. Because the owner signed off manual contact on the premise that
   the enquiries are visible in the admin panel, ask the owner to reconfirm the approach (or the chosen
   retrieval path) and record the reconfirmation in "Sign-off". The approach itself remains feasible.
