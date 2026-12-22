# Review log: E09 Webhook alert channel

## 2026-12-22 - E09 (baseline: b2f9134, reviewed: 6763389)

E09 - PASS-WITH-NITS - `WebhookAlertChannel` meets the task. It sends a `POST` through the built-in `fetch` with a 5 s `AbortSignal.timeout`, and it rejects on a timeout, a transport failure or a non-2xx response, without putting the URL in the error. Formatters are pluggable: the default is JSON `{ text, event }`, and the `ntfy` formatter sends a plain body with ASCII `Title`/`Priority`/`Tags` headers. The channel is registered only when `ALERT_WEBHOOK_URL` is set, and `env.ts` validates both variables without echoing the value. There is no new dependency, and the new tests fail when the sources are reverted. All five E08 review findings are resolved. The nits are:
- the format selection in `createConfiguredAlertChannels` is not tested;
- one `as` cast in the type guard;
- the `env.ts` validation is not tested;
- `config/env.ts` now imports from a service module.

**Done when, line by line:**
- [x] `webhook-alert-channel.ts` exports `WebhookAlertChannel`. Evidence: `apps/api/src/services/email-health/webhook-alert-channel.ts:77`; it is re-exported from `email-health/index.ts`.
- [x] It sends a `POST` to `ALERT_WEBHOOK_URL` with the built-in `fetch`:
  - `webhook-alert-channel.ts:95` defaults to `globalThis.fetch`, and `:110-115` sends `method: 'POST'`;
  - test "posts the event as JSON with a text field and the structured event" (`webhook-alert-channel.test.ts:91-110`) asserts the URL, the method, the `content-type` and the exact body.
- [x] A 5 second `AbortSignal.timeout`:
  - `WEBHOOK_TIMEOUT_MS = 5000` (`:41`), and `signal: AbortSignal.timeout(this.timeoutMs)` (`:114`);
  - the test at `:112-121` spies on `AbortSignal.timeout`, asserts it was called with `5000`, and checks that the signal reaches `fetch`.
- [x] A timeout or a non-2xx response rejects (the monitor isolates it):
  - `:116-122`: any `fetch` throw becomes `Alert webhook request failed (<error.name>)`;
  - `:128-130`: a non-OK response becomes `Alert webhook responded with HTTP <status>`;
  - tests `:123-133` (HTTP 500) and `:135-147` (`DOMException` `TimeoutError`) both assert that the URL host is absent from the error;
  - a mutation that disables the `!response.ok` branch makes 1 test fail.
- [x] The body is a `text` field plus a structured `event`: `JsonWebhookPayloadFormatter` (`webhook-payload-formatters.ts:98-118`). The structured `event` copies `lastError` code by code (`code`, `responseCode` only).
- [x] ntfy (owner input "Alert channel") gets a dedicated formatter:
  - `NtfyWebhookPayloadFormatter` (`webhook-payload-formatters.ts:138-153`) sends `text/plain; charset=utf-8` with the sentence as the body;
  - headers: `Title: Modular House: email delivery <type>`, `Priority: high|default`, `Tags: email-health,<type>`;
  - this matches ntfy's publish API: the raw body is the message, and `Title`, `Priority` and `Tags` are request headers. `high` and `default` are valid priority names;
  - all header values are ASCII, and the tags are plain words, not emoji shortcodes;
  - tests `:173-195`.

  This deviates from "a JSON POST whose `text` field ntfy accepts", because ntfy does not read a `text` field. The deviation is recorded in the change log and in the `tasks.md` note, and the owner input requires it. Accepted.
- [x] A payload formatter can be injected, so a new provider needs no channel change:
  - `WebhookAlertChannelOptions.formatter` (`webhook-alert-channel.ts:59-63`);
  - the registry is `WEBHOOK_PAYLOAD_FORMATTERS` (`webhook-payload-formatters.ts:160-163`);
  - the channel has no provider branches (Open-Closed).
- [x] `env.ts` gains `config.alerts` (`webhookUrl`, `failureThreshold`, `cooldownMs`, `verifyIntervalMs`), all optional, plus the added `webhookFormat`. Evidence:
  - `apps/api/src/config/env.ts:58-77` (interface with JSDoc) and `:234-243` (values);
  - `getOptionalUrlEnvVar` (`:162-175`): empty means undefined, and only absolute http(s) URLs are accepted;
  - `getAlertWebhookFormatEnvVar` (`:178-185`): trimmed, case-insensitive, `json` or `ntfy`, default `json`.

  Manual check by the reviewer (tsx, dummy env, no `.env` present):
  - `ftp://...` -> "must be an http or https URL";
  - a non-URL -> "must be an absolute URL";
  - `NTFY ` -> `ntfy`;
  - `slack` -> "must be one of: json, ntfy";
  - empty -> `webhookUrl` undefined.

  No error message contains the value.
- [x] `.env.example` and `apps/api/.env.example` document the variables. Both add an identical block:
  - `ALERT_WEBHOOK_URL=` (empty) and `ALERT_WEBHOOK_FORMAT=json`;
  - `EMAIL_ALERT_FAILURE_THRESHOLD=3` and `EMAIL_ALERT_COOLDOWN_MS=3600000`;
  - an ntfy topic placeholder `https://ntfy.sh/<long-random-topic>`.

  `MAIL_VERIFY_INTERVAL_MS` was already documented just above. No real URL is committed.
- [x] Registered only when `webhookUrl` is set:
  - `configured-channels.ts:50-63` (`settings.webhookUrl !== undefined`, default `config.alerts`);
  - tests `webhook-alert-channel.test.ts:209-220` (`['log']` without a URL, `['log', 'webhook']` with one);
  - the format wiring is not covered. See finding 1.
- [x] Tests first: `webhook-alert-channel.test.ts` stubs `fetch` through a typed `WebhookFetch` double (no network). It checks the URL, method, headers and body, the timeout and non-2xx rejection, and that the SMTP password and user are absent from the body and headers of every formatter (`:149-166`).
- [x] The tests pass: `npx vitest run src/services/email-health src/services/__tests__/mail-transport-health.test.ts` -> `Test Files 4 passed (4)`, `Tests 52 passed (52)`.
- [x] No new dependency is added. `git diff --name-only b2f9134 6763389` lists no `package.json` and no lockfile.
- [x] Red confirmed by the reviewer. I restored the following from b2f9134:
  - `env.ts`, `server.ts`;
  - `configured-channels.ts`, `email-health/index.ts`;
  - `email-health-monitor.ts`, `mail-transport-health.ts`.

  I also deleted `webhook-alert-channel.ts` and `webhook-payload-formatters.ts`. The run then gave `Failed Tests 12`:
  - 10 webhook tests (`WebhookAlertChannel is not a constructor`, and similar);
  - "does not carry a periodic request made during notification over to the next verification" (`expected [[false,false],[true,false]]`);
  - "settles every delivery even when the failure log itself throws" (`promise rejected "Error: logger failure"`).

  After `git checkout 6763389 -- apps`, everything passes again and `git status` is clean.
- [x] Mutations:
  - removing the periodic join mark (`mail-transport-health.ts:390`): 1 test fails ("marks a verification that a periodic tick joins while it runs");
  - disabling the non-2xx rejection: 1 test fails;
  - replacing `WEBHOOK_PAYLOAD_FORMATTERS[settings.webhookFormat]` with `.json`: 0 tests fail (finding 1).

**E08 review findings (carried in this commit):**
1. Resolved: `verifyIntervalMs` was kept, as a single read. `MAIL_VERIFY_INTERVAL_MS` is read once (`env.ts:197`) and shared by `mail.verifyIntervalMs` (`:232`) and `alerts.verifyIntervalMs` (`:242`). The two values can no longer disagree, and the E04 note ("reuse `config.mail.verifyIntervalMs`") is honoured in substance.

   Keeping it is the right call, because E09's Outcome names `verifyIntervalMs` under `config.alerts`. Removing it would contradict the task this commit implements.

   The member still has no consumer: `mailer.ts:363` reads `config.mail.verifyIntervalMs`. Its JSDoc (`env.ts:71-76`) says it is exposed for alerting settings, which is accurate. Not raised again.
2. Resolved: the per-verification `VerificationMark` (`mail-transport-health.ts:161-166`, `:371-393`, `:414-418`) replaces the shared flag:
   - the mark is closed (`recorded = true`) before listeners and observers run;
   - a join made afterwards is ignored;
   - `inFlightMark` is cleared together with `inFlight` in `.finally()`;
   - the comment is corrected.
3. Resolved: there are two new tests. "Marks a verification that a periodic tick joins while it runs" is killed by the join-mark mutation. "Does not carry a periodic request ... over to the next verification" fails on the baseline code.
4. Resolved: the failure log is wrapped in its own `try/catch` (`email-health-monitor.ts:270-277`), so `deliver()` and `flush()` cannot reject. The comment at `:248-249` is now accurate. A new test with a throwing logger passes, and it fails on the baseline code.
5. Resolved: `detachEmailHealthMonitor()` moved into the `server.close` callback (`server.ts:45-48`), before `flush()` and `prisma.$disconnect()`. The comment explains why: draining requests are still monitored.

**Re-run by the reviewer:**
- `npx vitest run src/services/email-health src/services/__tests__/mail-transport-health.test.ts` (apps/api) -> 4 files, 52 tests passed.
- `pnpm --filter @modular-house/api lint` -> exit 0.
- `pnpm --filter @modular-house/api typecheck` -> exit 0.
- `npx tsc --noEmit -p tsconfig.test.json` (apps/api) -> exit 0.
- `npx vitest run` (apps/api, `.env.test`, localhost:5434) -> exit 0, `Test Files 70 passed (70)`, `Tests 642 passed (642)`.
- Revert to the baseline sources -> 12 tests red. Restored.
- `env.ts` validation checked manually with tsx (see above).

**Typing audit:** `any` found: none. The typing grep (`\bany\b|as unknown as|@ts-(ignore|expect-error)`) has no hits. There is no non-null `!`.

There is one `as` cast: `(ALERT_WEBHOOK_FORMATS as readonly string[])` at `webhook-payload-formatters.ts:167`. It is a widening cast in the type guard; see finding 2.

`unknown` uses:
- `webhook-alert-channel.test.ts:130` and `:144`: `failure.catch((error: unknown) => ...)`. This is a promise rejection reason, which is untyped by nature, and it is only stringified.
- The `catch (error)` at `webhook-alert-channel.ts:116` is implicitly `unknown`. It holds errors thrown by `fetch` (external input) and is narrowed with `instanceof Error`.
- The `fetch` `Response` is used only through its typed `ok`, `status` and `body`, and no response body is parsed, so no `unknown` narrowing is needed.

**Secrets audit:** credentials, recipient addresses or message bodies in logs, health output or alert payloads: none.

Secrets grep hits:
- the `.env.example` context line `MAIL_INTERNAL_TO=admin@modular.house` (pre-existing placeholder);
- the `ALERT_WEBHOOK_URL` documentation and its empty placeholder;
- the env reader;
- the test fixture `https://hooks.example.test/...` and the test's own `smtp-password-value`.

How each output path is protected:
- Webhook payloads come only from event fields: type, timestamps, the count, and the `code`/`responseCode` copied one by one. The text comes from `formatEmailHealthMessage`, which prints codes only.
- Errors carry the error class name or the HTTP status, never the URL or the `fetch` error message or cause. The monitor logs only that message (`email-health-monitor.ts`, channel failure fields).
- `env.ts` errors name the variable only.
- The URL is held in a private field and never logged.

**Diff audit:** `git diff --name-only b2f9134 6763389` lists 16 files, and each is named in the change logs: yes.
- The E09 log names the two new sources, `configured-channels.ts`, `index.ts`, `env.ts`, both `.env.example` files, the new test file and `tasks.md`.
- Its "Deviations" names the E08 fix files (`mail-transport-health.ts` and its test, `email-health-monitor.ts` and its test, `server.ts`), which the new E08 change-log entry describes.
- The remaining two files are the two change logs themselves.

Dependency or lockfile changes: none. `new MailerService(` appears in source only at `apps/api/src/services/mailer.ts:653`.

**Deviations judged:**
1. The `ntfy` formatter and `ALERT_WEBHOOK_FORMAT`: accepted. The owner input requires an ntfy formatter, and the JSON default stays Slack-compatible.
2. Errors never quote the URL: accepted. Webhook URLs are bearer credentials.
3. The response body is cancelled after the status is read: accepted. It frees the connection and has no effect on the contract.
4. The E08 fixes share this commit because `env.ts` changes for both tasks: accepted. Both change logs record it.
5. Enabling the webhook in production needs `cd.yml` to pass `ALERT_WEBHOOK_URL`/`ALERT_WEBHOOK_FORMAT` through from GitHub secrets: correctly left open for the owner. It is outside `tasks.md`, and E14 should list it.

**Findings:**
1. `apps/api/src/services/email-health/configured-channels.ts:60` and `apps/api/src/services/email-health/__tests__/webhook-alert-channel.test.ts:216-220` - nit - Nothing tests that `webhookFormat` selects the formatter. Replacing `WEBHOOK_PAYLOAD_FORMATTERS[settings.webhookFormat]` with `WEBHOOK_PAYLOAD_FORMATTERS.json` passes all 11 tests. With that bug, production ntfy would receive raw JSON as the notification text. Fix asked: in the "registers the webhook channel" test, stub `globalThis.fetch` with `vi.stubGlobal` (the channel reads the global when it sends), call `notify()` on the registered webhook channel with `webhookFormat: 'ntfy'`, and assert a `text/plain` content type and the `Title` header.
2. `apps/api/src/services/email-health/webhook-payload-formatters.ts:167` - nit - `(ALERT_WEBHOOK_FORMATS as readonly string[]).includes(value)` uses an `as` cast, which "Typing rules" forbids even though this one only widens. Fix asked: write the guard without a cast, for example `return ALERT_WEBHOOK_FORMATS.some((format) => format === value);`.
3. `apps/api/src/config/env.ts:162-185` - nit - The new validation of `ALERT_WEBHOOK_URL` and `ALERT_WEBHOOK_FORMAT` has no test. Its key promise, that the error never echoes the URL, rests on code reading alone; the reviewer checked it by hand. Fix asked: add a test using `vi.stubEnv` and `vi.resetModules()` with a dynamic import of `config/env.js`. Cover an `ftp:` URL, a non-URL and an unknown format (each rejects, and the message does not contain the value), plus an empty URL (`webhookUrl` is undefined) and `' NTFY '` (normalised to `ntfy`).
4. `apps/api/src/config/env.ts:5-8` - nit - The configuration module now imports from `services/email-health/webhook-payload-formatters.ts`, so the lowest layer depends on a service module. There is no cycle today, but if that module, or anything it imports, ever reads `config`, an import cycle forms at boot. Fix asked: move `AlertWebhookFormat`, `ALERT_WEBHOOK_FORMATS` and `isAlertWebhookFormat` into a dependency-free module, for example `email-health/alert-webhook-format.ts`, which both `env.ts` and the formatters import. Alternatively, add a comment at the import stating that the formatters module must never import `config`.
