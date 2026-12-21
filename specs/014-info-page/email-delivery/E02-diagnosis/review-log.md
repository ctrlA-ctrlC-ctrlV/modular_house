# Review log: E02 Diagnosis findings (owner run)

## 2026-12-21 - E02 (baseline: 98a5dc0, reviewed: 75de219)

E02 - PASS-WITH-NITS - verdict C (stale `MAIL_PASS` secret) made silent by A agrees with the E01 counts and
with the code; evidence gaps are recorded honestly; one stale claim about the root `.env` to correct

**Done when, line by line:**
- [x] The owner has confirmed the findings - `findings.md:3` records the owner's confirmation on 2026-12-21;
  the coordinator relayed the same confirmation to this review. The reviewer cannot observe the owner
  directly, so this rests on the relayed record.
- [x] If the cause is C, the owner fixes the credentials or sender on the server - the owner updated the
  `MAIL_PASS` GitHub secret and re-ran CD; the live site sends again (`findings.md`, "Outage window",
  "Restored"; `change-log.md`, "Checks"). Production state is owner-reported, not verified by the reviewer.
- [x] The code tasks below still go ahead - `findings.md`, "Follow-up" keeps E03 to E06, Phase 3 and E13.

**Outcome, element by element:**
- [x] Start date - last success 2026-11-07, first failure 2026-11-17T10:21:54.621Z (`findings.md`, "Outage
  window"), matching the owner-supplied E01 output.
- [x] Counts by status - 21 total; 12 sent; 9 failed (C: 1, A: 8); 0 not-sent / missing / invalid
  (`findings.md`, "Counts"). 12 + 9 + 0 = 21, consistent.
- [x] Log lines - not collected; recorded as a gap at `findings.md:48` and `change-log.md`, "Deviations".
  Acceptable: the E01 report carries the persisted provider response (`535 5.7.8`) and the cause-A skip
  reason, which are the facts the verdict needs. The container logs would only date the restart inside the
  2026-11-17 to 2026-11-22 window. Not blocking.
- [x] `test-email.ts` result - not run; recorded at `findings.md:52` and `change-log.md:31`. The substitutes
  (owner's live-site confirmation after the redeploy; a local `transporter.verify()` that went from
  `EAUTH 535` to OK with no message sent) cover the same question: does the credential now authenticate.
  Acceptable, and consistent with the rule that agents never send email. Not blocking.
- [x] Verdict naming causes with evidence - C (535 with 3 attempts on the first failure, plus the owner's
  password change) and A (8 later failures with `SMTP connection not available`, attempts 0). B and D are
  noted as present but not contributing.

**Verdict reasoning checked against the code:**
- `apps/api/src/services/mailer.ts:99` assigns `verificationPromise = this.verifyConnection()` once, in the
  constructor; `isReady` is written only at `:113` and `:121` inside `verifyConnection()`. `ensureReady()`
  (`:135-142`) awaits that single promise and returns `false` on rejection. `mailer` is a module singleton
  (`:320`). So a failed boot verify yields `false` for the life of the process.
- `apps/api/src/services/submissions.ts:408-417` (internal) and `:658` (customer) return
  `{ status: 'failure', reason: 'SMTP connection not available', attempts: 0 }` when `ensureReady()` is
  false. The cause-A signature in the report therefore implies a process start whose verify failed, which
  matches the claim that a restart happened between 2026-11-17T10:21Z and 2026-11-22T20:39Z, and that the CD
  redeploy cleared it.
- The cause-C failure with `attempts: 3` is consistent with `shouldRetry()` (`mailer.ts:161`) retrying every
  5xx, including `535`, up to `MAX_RETRY_ATTEMPTS = 3` (`:7`): the process had verified at boot with the old
  password, so it attempted the send and the provider rejected it.
- The statement that admin 2FA and reset email were affected follows from cause D (a fresh `MailerService`
  per request, each authenticating with the same stale credential); it is inference, not report evidence,
  which is fine for a records task.
- `apps/api/src/config/env.ts:11-15`: the loader takes the first existing file of
  `apps/.env` (line 12; its comment says "root" but `../../../` from `src/config` resolves to `apps/`),
  `<cwd>/.env` (line 13), `<cwd>/../../.env` (line 14). Started from `apps/api`, it loads `apps/api/.env`
  when present and falls back to the root `.env` only if it is absent; started from the repository root, it
  loads the root `.env`. `apps/.env` does not exist locally. The findings' summary ("only when started from
  the repository root") is right for this machine, where `apps/api/.env` exists, but incomplete (nit 2).
- The findings' claim that the root `.env` "still names `mail.sdeal.ie`" does not hold: the root `.env`
  `MAIL_HOST` reads `mail.modularhouse.ie` (file modified 2026-12-21 12:16 UTC, before the task commit at
  14:41 UTC); the only `sdeal` value in it is an admin login address key, not the mail host (nit 1). Only key
  names and the host value were inspected; no secret values were read or printed.

**Re-run by the reviewer:** no tests exist for this task ("Tests first: none (records only)"); the API suite
was not run, as instructed. No production connection, no `test-email.ts`, no email sent.

**Typing audit:** not applicable, no code. `git diff 98a5dc0 75de219 | grep -nE "\bany\b|as unknown
as|@ts-(ignore|expect-error)"` -> no hits. `unknown` uses: none.

**Secrets audit:** `git diff 98a5dc0 75de219 | grep -niE "MAIL_PASS|password|webhook_url|@[a-z0-9-]+\.[a-z]"`
-> 9 hits, all prose naming the `MAIL_PASS` key or "password" as a word; no value. No credentials, no email
addresses, no customer names or message bodies are committed. The one identifier committed is a submission
UUID (`findings.md`, "Outage window"), which is not personal data. The SMTP host `mail.modularhouse.ie` is a
public hostname, not a secret. The owner's report output file is not in the diff. Credentials, recipient
addresses or message bodies in logs, health output or alert payloads: none (no code changed).

**Diff audit:** `git diff --name-only 98a5dc0 75de219` lists 3 files (`E02-diagnosis/change-log.md`,
`E02-diagnosis/findings.md`, `tasks.md`); each is named in the change log: yes. Code changes: none.
Dependency or lockfile changes: none.

**Findings:**
1. `findings.md:68` and `change-log.md:37` - nit - the root `.env` already names `mail.modularhouse.ie`, not
   `mail.sdeal.ie`. Correct or drop the bullet in both files (if the owner changed it during the session,
   say so).
2. `findings.md:68-69` - nit - describe `env.ts:11-15` precisely: first existing file wins among `apps/.env`
   (line 12, mislabelled "root" in its comment), `<cwd>/.env`, `<cwd>/../../.env`; the root `.env` is also
   loaded from `apps/api` when `apps/api/.env` is absent. Optionally note that dotenv does not override
   variables already set in the process environment.
3. `implementation-script.md:26-29` - nit - the owner inputs "Production evidence" and "SMTP provider and
   limits" are still `____`, although the script says the latter is needed in the E02 verdict. Either have
   the owner fill them (a pointer to `E02-diagnosis/findings.md` for the first) or state in `findings.md`
   that verdict C does not depend on provider limits and that the input is deferred to E14.
