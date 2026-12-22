# Review log: E11 GET /health/email

## 2026-12-22 - E11 (baseline: c75a1e4, reviewed: 32bcd1f)

E11 - PASS-WITH-NITS - tests re-run green and fail on revert; auth, the 200/503 mapping, the secret-free projection
and the flood guard hold; three documentation and coverage nits.

**Done when, line by line:**
- [x] Token or admin JWT required - `health-email.ts:149-156` (constant-time token check, else `authenticateJWT`);
  tests `health-email.test.ts:105-134`; real-app 401 at `:231`.
- [x] Body `{ state, lastSuccessAt, lastVerifiedAt, consecutiveFailures, lastErrorCode }`, code only -
  `health-email.ts:165-171` explicit projection; `toErrorCode` (`:111-119`) never returns `message`; test `:196-207`.
- [x] 200 when `up`, 503 otherwise - `health-email.ts:175`; tests `:142`, `:158`, `:175`.
- [x] TTL-honouring check - new `probe()` (`mail-transport-health.ts:258-264`) instead of `check()`, which verifies a
  `down` transport on every call; deviation agreed. Tests: probe block (4) and `health-email.test.ts:209`.
- [x] `GET /health` unchanged - `health.ts` not in the diff; `health.test.ts` passes.
- [x] Token documented in both `.env.example` files with empty placeholders.

**Re-run by the reviewer:**
- `npx vitest run src/routes/health-email.test.ts src/services/__tests__/mail-transport-health.test.ts
  src/routes/health.test.ts src/config/__tests__/env-health.test.ts` -> `Tests 42 passed (42)`
- `pnpm lint`, `pnpm typecheck`, `npx tsc --noEmit -p tsconfig.test.json` -> exit 0
- `npx vitest run` (apps/api) -> `Test Files 74 passed (74)`, `Tests 679 passed (679)`
- Revert (app.ts, env.ts, mail-transport-health.ts from c75a1e4; route file removed) -> 3 files failed, 7 tests
  failed; `health.test.ts` still passed. Restored; tree clean; 42/42.

**Typing audit:** `any` found: none (prose only). No `as` casts, `@ts-*` or `!`. `unknown` uses: one caught error in
`env-health.test.ts`, used through `String(error)`.

**Secrets audit:** credentials, recipient addresses or message bodies in logs, health output or alert payloads:
none. Test-only fake addresses assert their absence; the token is never logged; the env error does not echo it.

**Diff audit:** `git diff --name-only c75a1e4 32bcd1f` lists 11 files; each is named in the change log: yes.
Dependency or lockfile changes: none. `new MailerService(` in source only at `mailer.ts:653`.

**Notes:** constant-time comparison sound (SHA-256 digests, equal lengths); probe timeout leaks no timer and no
unhandled rejection; concurrent probes share one verification; `app.ts` reads `mailer.health` lazily. Side effect
(no fix needed): probe-started verifications count as failures while mail is down, so uptime polling can bring the
`down` alert forward; cooldown still applies.

**Findings:**
1. `apps/api/src/routes/health-email.ts:155`, header `:12`, `.env.example` comments - nit - the fallback accepts an
   access token of any admin-panel role (viewer, editor), not only `admin`. Fix: say "any admin-panel access token"
   in the docs, or add a role check with a test.
2. `E11-email-health-endpoint/change-log.md:34` - nit - the "Passing run" omits `env-health.test.ts` (39, not 42).
3. `apps/api/src/routes/health-email.test.ts:224-234` - nit - no real-app test proves the token and the lazy
   `mailer.health` adapter are wired through. Fix (optional): one real-app test with the token expecting 200 or 503.
