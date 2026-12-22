# Review log: E13 Follow-up list for the outage window

## 2026-12-21 - E13 fix round (baseline: dd9bf8a, reviewed: 6a5718c)

E13 - PASS-WITH-NITS - finding 1 is resolved: the steps now use the authenticated CSV export, which exists
and works as described, the personal-data handling is recorded, and the owner's reconfirmation is in
"Sign-off"; two documentation nits remain.

**Done when, line by line:**
- [x] The owner has signed off the follow-up approach - `follow-up.md`, section "Sign-off": manual contact,
  reconfirmed on 2026-12-21 after the review, with the CSV export as the retrieval route. Matches the owner
  answer recorded in the coordinator session ("Manual, via CSV export").

**Previous finding 1 (blocking), resolution checked against the code:**
- [x] No reference to an admin Submissions page remains: `grep -n "admin panel" follow-up.md` -> no matches;
  the "Scope", "Affected submissions" and "Approach chosen" sections now name the production database and the
  CSV export.
- [x] Route exists: `apps/api/src/app.ts:73` mounts `/admin/submissions`;
  `apps/api/src/routes/admin/submissions.ts:31` serves `GET /export.csv` behind
  `requirePermission('submissions', 'export')`.
- [x] Permission is grantable: `apps/api/src/seed/seedData.ts:73` seeds `submissions:export`.
- [x] Bearer token method is correct: `apps/api/src/middleware/auth.ts:24-26` reads
  `Authorization: Bearer <token>`, and the admin client attaches that header to its requests
  (`apps/web/src/admin/auth/apiClient.ts:63-65`), so the token can be copied from the Network tab as step 1
  says.
- [x] Columns named in step 2 (`ID`, `Created At`, `First Name`, `Last Name`, `Email`, `Phone`, `Product`,
  `Message`) are all in `apps/api/src/services/submissionsExport.ts:46-62`.
- [x] The client path mismatch (`apps/web/src/lib/apiClient.ts:408` calls `/admin/submissions/export`) is
  stated correctly and recorded for the owner as outside `tasks.md`.
- [x] Personal-data handling: step 6 requires deletion of the CSV and copies, storage outside the working tree
  and no sharing; step 5 forbids committing names, addresses or ids.
- [x] Facts unchanged from the first round (window, 9 failures, causes C: 1 and A: 8, 0 lost), still in line
  with `E02-diagnosis/findings.md`.

**Re-run by the reviewer:** not applicable (records only; no tests, nothing to revert). Audits below.

**Typing audit:** `git diff dd9bf8a 6a5718c | grep -nE "\bany\b|as unknown as|@ts-(ignore|expect-error)"` ->
2 hits, both the English word "any" in prose (diff lines 96 and 113: "any `/admin/...` request", "any
copies"). `any` found in code: none. `unknown` uses: none (no code in the diff).

**Secrets audit:** `git diff dd9bf8a 6a5718c | grep -niE "MAIL_PASS|password|webhook_url|@[a-z0-9-]+\.[a-z]"`
-> 1 hit, diff line 14, the phrase "password reset" naming an admin route in the change log; no credential.
Submission-id check `git diff dd9bf8a 6a5718c | grep -nE "[0-9a-f]{8}-[0-9a-f]{4}-"` -> no matches. The
`curl` example uses the placeholders `<token>` and `<API base URL>`; no real token, host or address is
committed. Credentials, recipient addresses or message bodies in logs, health output or alert payloads: none.

**Diff audit:** `git diff --name-only dd9bf8a 6a5718c` lists 3 files (`E13-outage-follow-up/change-log.md`,
`E13-outage-follow-up/follow-up.md`, `tasks.md`); each is named in the change log: no, `tasks.md` is not listed
under "Files changed" of the new entry (nit 1). Dependency or lockfile changes: none. Commit message
`docs(email-delivery): fix the e13 follow-up retrieval route after review` is one line (72 characters), lower
case, no full stop, no body or trailer: complies with the commit rule.

**Findings:**
1. `E13-outage-follow-up/change-log.md:18-21` (new entry, "Green"), severity: nit. "Files changed" lists
   `follow-up.md` and the change log but not `tasks.md`, which the commit also changes (the E13 note now
   mentions the CSV export). Fix asked for: add `tasks.md` (E13 note updated) to that line in a later commit.
2. `E13-outage-follow-up/follow-up.md:68` and `:79-81` ("Steps for the team", steps 2 and 6), severity: nit.
   The `curl` command writes `submissions.csv` to the current directory, and the instruction to save it
   outside the repository working tree appears only in step 6, after the download. A team member running the
   command from the repository would place customer personal data in the working tree, where `git add` by
   name is the only safeguard. Fix asked for: move the "save outside the repository working tree" instruction
   into step 2, or give the `-o` path as a location outside the repository (for example
   `-o "$HOME/submissions.csv"`).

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
