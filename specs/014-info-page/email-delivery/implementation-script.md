# AI implementation script: email delivery outage

> Owner: fill in the Owner inputs, set the SESSION GOAL, then paste this whole file into a new chat.
> Run one phase per chat. The worklist lives in `tasks.md` in this folder; it also records progress.

---

**SESSION GOAL:** Phase 1

You are implementing `specs/014-info-page/email-delivery/plan.md` in this monorepo (`apps/api`,
`apps/web`, `packages/ui`), on branch `fix/email-delivery` (create it from `main` if it does not exist).
Work only on the phase named in the SESSION GOAL, one task at a time, in the order given in
`specs/014-info-page/email-delivery/tasks.md`.

Every code task is test-first:
1. Write a test that fails.
2. Make the smallest change that makes it pass.
3. Tidy up with the tests still green.

Tasks marked "Tests first: none" only record evidence or decisions.

## Owner inputs

Never guess a blank value. A blank input blocks only the tasks listed beside it.

- **Production evidence** (blocks E02 and E13): the output of the E01 report run against production, the
  relevant API container log lines, and the result of `apps/api/scripts/test-email.ts` run on the
  server. The owner runs these. The agent has no access to production. **Collected (2026-12-21):** see
  `E02-diagnosis/findings.md` (the E01 report run by the owner; container log lines and `test-email.ts`
  replaced by the owner's live-site check and a local `verify()`).
- **SMTP provider and limits** (needed in the E02 verdict and the E14 runbook): **a self-hosted Linux mail
  server (`mail.modularhouse.ie`, port 587); the owner states it has no sending limit.**
- **Alert channel** (blocks E09): Slack, ntfy, Pushover or other, and whether a webhook URL exists for
  staging. The URL itself goes only into the server's `.env`, never into this file or a commit. **ntfy**
  (chosen for zero cost; no budget for a paid channel). The public ntfy.sh server with a long random topic,
  or a self-hosted ntfy later. No URL exists yet, for staging or production: the owner creates the topic.
  ntfy treats a plain request body as the message, so E09 adds an ntfy payload formatter.
- **Migration approval** (blocks E10): yes for a `SystemAlert` table, or no for in-memory alert state.
  **Yes** (approved 2026-12-21).
- **Resend scope** (blocks E12): internal notification only, or internal notification plus customer
  confirmation. **Internal notification only** (the team email; no customer confirmation).

## Sources of truth, in order

1. This file: owner inputs, decisions and rules.
2. `specs/014-info-page/email-delivery/tasks.md`: the worklist. Each task quotes its sources.
3. `specs/014-info-page/email-delivery/plan.md`: causes, design and scope.
4. `specs/012-panel-phase-1/plan.md`, section "4.2" (E-MAILFAIL), for the auth email failure behaviour.
5. `.docs/COMMIT_CONVENTION.md`: commit types, as narrowed by the commit rule below.

If two sources conflict, or the code no longer matches the plan, stop and ask. The decisions below are
settled and must not be re-opened.

## Decisions already made

1. **Email never reports an email outage.** Alerts go to the logs, a webhook and the admin banner. No
   alert channel uses `MailerService`.
2. **Existing contracts stay as they are (Open-Closed).**
   - `sendEmail`, `sendInternalNotification` and `sendCustomerConfirmation` keep their signatures and
     their `EmailResult` return value. Throwing behaviour is added as a new method
     (`sendEmailOrThrow`).
   - Readiness moves into a new class (`MailTransportHealth`). `MailerService` hands readiness to it, and
     `ensureReady()` and `ready` keep their signatures.
   - New alert destinations are new `EmailHealthAlertChannel` classes. They never add branches to the
     monitor.
3. **No new dependencies.** The webhook uses Node's built-in `fetch` and `AbortSignal.timeout`. The API
   image runs `node:20-slim`, where both are available.
4. **One mailer per process.** Only `apps/api/src/services/mailer.ts` constructs `MailerService`. Other
   code receives the exported `mailer` singleton or an injected instance.
5. **Tests never touch SMTP or the network.** The transport is injected through `MailerDependencies` (E03)
   and `fetch` is stubbed. API tests run against the local database on port 5434 only.
6. **Health output carries no secrets.** `/health/email`, logs and alert payloads may include the state,
   timestamps, counts and SMTP codes or error codes. They never include `MAIL_PASS`, `MAIL_USER`,
   recipient addresses or message bodies.
7. **Polling cannot flood the provider.** Every verify goes through `MailTransportHealth.check()`, which
   honours a TTL. The periodic timer is `unref()`ed and is stopped on shutdown.

## Start of session

1. Run `git status` and check the branch. `CLAUDE.md` and `.claude/settings.json` may hold the owner's
   uncommitted changes: leave them alone and never commit them. If anything else is uncommitted, stop
   and report it.
2. Find the first unticked task of your phase in `tasks.md` and check that its owner inputs are filled
   in.
3. Find code with graphify before searching or reading files:
   - Run `graphify query "<question>"` first.
   - Use `graphify explain "<symbol>"` for a single class or function.
   - Read raw files only for lines the graph has already found.
   - Put this rule in the prompt of any subagent that explores code.
4. State the phase in two or three lines, then begin.

## For each task

1. **Create the task folder** `specs/014-info-page/email-delivery/<task id>-<slug>/` using the folder name
   printed beside the task. Create `change-log.md` from the template in "Log templates" before writing
   code. Leave `review-log.md` to the reviewer.
2. **Red.** Write the test listed under "Tests first". Run it and confirm it fails for the expected reason:
   a missing export or a wrong value, not a syntax error. Paste the failing line into the change log.
3. **Green.** Make the smallest change that passes. Run the test again and paste the passing summary.
4. **Refactor.** Tidy names and comments with the tests still green.
5. Run lint, typecheck and the tests of every package you changed.
6. Tick the box in `tasks.md` only when every "Done when" line is met. Add a `> note:` line below it for
   any deviation, and record the same deviation in the change log.
7. Commit the task by itself, following the commit rule. Include the ticked box in `tasks.md` and the
   task folder.
8. Hand the task to the reviewer (see "Reviewer instructions"). Start the next task only when the
   reviewer's verdict is PASS or PASS-WITH-NITS. Fix a FAIL in the same task folder, with a new
   change-log entry.

## Typing rules

- Every service dependency set is an exported `interface`, for example `MailerDependencies` or
  `EmailHealthMonitorOptions`. Each member has a JSDoc line, and each optional member has an `@default`.
- Event payloads and results are named interfaces, not inline object types. Event kinds are string
  literal unions (`'degraded' | 'down' | 'recovered'`).
- Never use `any`, in code or in tests. Do not silence the type checker with `as` casts, `@ts-ignore`,
  `@ts-expect-error` or non-null `!`. The one exception is a test double that is typed against the real
  interface.
- Use `unknown` only for data from outside the program, then narrow it with a type guard before use.
  Here that means:
  - Nodemailer errors (`responseCode`, `code`, `response`);
  - the JSON in `submissions.email_log` (parsed with `emailLogSchema`);
  - `fetch` responses;
  - environment variables, which are read only in `config/env.ts`.
- Constants are `SCREAMING_SNAKE_CASE`, and configurable values come from `config`, not literals spread
  through services.

## Code and comment rules

- Follow the Open-Closed Principle as set out in "Decisions already made", item 2.
- Use conventional naming: classes in `PascalCase`, files in `kebab-case` (matching `mail-transport-health.ts`),
  and admin web components in `PascalCase.tsx` beside their tests. No emoji anywhere in code, logs or
  alert text.
- Every new file opens with a documentation header covering its purpose, responsibilities,
  collaborators and extension points. Match the headers in `apps/api/src/services/submissions.ts` and
  `apps/web/src/routes/HouseExtension.tsx`.
- Write inline comments for each section, block and key line, in documentation style:
  - state what the code does and why;
  - no first person, and no conversational or directive phrasing;
  - write for a graduate-level developer familiar with modern practice;
  - optimise for clarity, consistency and long-term maintainability.
- Log entries are structured (`logger.error({ ... }, 'message')`) and include `alert: 'email-health'`
  where they relate to alerting, so log search can find them.

## Commit rule

- Write one line: `type(scope): summary`.
  - Use the types in `.docs/COMMIT_CONVENTION.md` (section "Type").
  - Keep it to 100 characters.
  - Start the summary in lower case, with no full stop.
- No body and no footer. That includes `Co-Authored-By` and "Generated with" lines, and it overrides
  any default attribution setting.
- Stage files by name. Never use `git add .` or `git add -A`.
- Do not push, and do not rewrite existing commits unless the owner asks.
- Scopes:
  - `api` for `apps/api`;
  - `web` for `apps/web`;
  - `ui` for `packages/ui`;
  - `email-delivery` for the task folders when they are committed alone.

Example: `git commit -m "fix(api): re-verify the smtp transport after a failed boot check"`

## Log templates

### `specs/014-info-page/email-delivery/<task folder>/change-log.md` (written by the coder)

Keep the newest entry on top, with one entry per working session on the task, including fixes after a
FAIL.

```markdown
# Change log: <task id> <task title>

## [<ISO 8601 time with offset>] - <commit message>

**Outcome sought:** <the task's "Outcome" line, copied>
**Sources:** <documents and sections used, e.g. plan.md, section "2. Causes found in the code", item A>

### Red
- Test: `<path>` - `<test name>`
- Failure seen: `<the assertion line from the runner>`

### Green
- Files changed: `<path>` (<one-line reason>), ...
- Passing run: `<command>` -> `<summary line>`

### Checks
- `<command>` -> <result>

### Deviations
- <what differs from the task text, and why; "none" if none>

### Open for the owner
- <question or manual check; "none" if none>
```

### `specs/014-info-page/email-delivery/<task folder>/review-log.md` (written by the reviewer)

```markdown
# Review log: <task id> <task title>

## <YYYY-MM-DD> - <task id> (baseline: <commit before the task>, reviewed: <task commit>)

<task id> - <PASS | PASS-WITH-NITS | FAIL> - <fragment summarising the verdict>

**Done when, line by line:**
- [x] <line> - <evidence: command run and result, or file and line>

**Re-run by the reviewer:** `<command>` -> <result>

**Typing audit:** `any` found: <none | locations>. `unknown` uses: <none | each one and why it is
external input>.

**Secrets audit:** credentials, recipient addresses or message bodies in logs, health output or alert
payloads: <none | locations>.

**Diff audit:** `git diff --name-only <baseline> <task commit>` lists <n> files; each is named in the
change log: <yes | no, list>. Dependency or lockfile changes: <none | list>.

**Findings:** <numbered list with file:line, severity (blocking | nit), and the fix asked for>
```

## Reviewer instructions

Run the review in a fresh chat or a separate agent, not in the coder's session.

1. Read the task in `tasks.md` and its `change-log.md`. Do not trust the change log's claims:
   - re-run the tests named under "Tests first", and the checks;
   - revert the change locally, run the tests and confirm they fail, then restore it.
2. Check every "Done when" line against evidence and write the verdict in `review-log.md`.
3. Audit typing with
   `git diff <baseline> <commit> | grep -nE "\bany\b|as unknown as|@ts-(ignore|expect-error)"`,
   and justify or reject every hit against "Typing rules".
4. Audit secrets with
   `git diff <baseline> <commit> | grep -niE "MAIL_PASS|password|webhook_url|@[a-z0-9-]+\.[a-z]"`,
   and confirm that no hit sends a secret or an address to logs, health output or alerts.
5. Confirm that `new MailerService(` appears only in `apps/api/src/services/mailer.ts` (from E06 on).
6. Commit only the review log: `docs(email-delivery): review <task id>`.

## Rules

- Do only what `tasks.md` says. Changes to the email templates, the submission form or the analytics
  pipeline are out of scope.
- Never deploy. Never run or edit `docker-compose.prod.yml`, and never connect to the production server or
  database: the owner collects the production evidence.
- Never send real email, including from `test-email.ts`. That script is for the owner to run.
- Do not add dependencies. Add the E10 migration only once "Migration approval" is yes.
- Never commit webhook URLs, tokens, SMTP credentials or customer personal data. Placeholder values go in
  the `.env.example` files only.
- Change an existing service only by adding an optional dependency or a new method, with a default that
  leaves current callers unchanged, and add a regression test when you do.

## Stop and ask when

- A required owner input is blank.
- A test still fails after three honest attempts. Report what you tried and the error.
- The fix needs work outside `tasks.md`, or the code contradicts an item in "Decisions already made".
- E02 points to a cause the plan does not cover.

## Checks before finishing a phase

```
pnpm --filter @modular-house/api lint
pnpm --filter @modular-house/api typecheck
pnpm --filter @modular-house/api test:run -- --no-file-parallelism
```

The API suite needs the local database on port 5434. If it is unreachable, start Docker Desktop and wait
for the `modular-house-postgres` container to be healthy. CI also runs `db:seed`, which the local database
may already have, so a green local run does not prove CI is green.

In Phase 3 (E10 changes `apps/web`), also run:

```
pnpm --filter @modular-house/web test:run
pnpm lint
pnpm typecheck
```

In Phase 4, also run `pnpm build`.

Run `graphify update .` after code changes. Report every failure as it is, including ones that were there
before you started.

## Handoff

Finish with:
- **Completed:** task ids, commits and task folders
- **Reviews:** the verdict for each task from its `review-log.md`, or "awaiting review"
- **Checks:** the commands run and their results
- **Deviations:** what changed from the task text, and why
- **Needs the owner:** open questions, owner-run commands and manual checks
- **Next:** the first unticked task in `tasks.md`
