# Review log: T21 Typed analytics adapter

## 2026-12-18 - T21 (baseline: fa88b89, reviewed: 81b0581)

T21 - PASS-WITH-NITS - `events.ts` exports the six-event `AnalyticsEventMap` and a generic, consent-gated
`trackEvent` that no-ops without `window` or `gtag`; every runtime test fails when its guard is removed and the
type-level tests fail `tsc` when a payload drifts. Two minor findings: an untested `window`-absent branch and a
union-typed name that lets a mismatched payload compile.

**Done when, line by line:**
- [x] Outcome: `AnalyticsEventMap` exported with `tab_view { tab }`, `layer_view { tab; layer }`, `reached_end { tab }`,
  `size_pick { size }`, `quote_click { size }`, `checklist_copy` (empty) - `apps/web/src/analytics/events.ts:100-107`,
  payload types at `:53-89`. Matches the event table in `specs/014-info-page/plan.md`, section "5. Analytics".
- [x] Outcome: `trackEvent<K extends keyof AnalyticsEventMap>(name: K, params: AnalyticsEventMap[K]): void` -
  `events.ts:126` (uses the alias `AnalyticsEventName = keyof AnalyticsEventMap`, `:110`; same signature).
- [x] Outcome: calls `window.gtag('event', name, params)` only with consent - `events.ts:133-135` (`hasAnalyticsConsent()`
  read per call), `:145`. Mutation: gate disabled -> `does not call gtag without analytics consent` and
  `reads consent at call time ...` fail (2 failed | 8 passed); restored.
- [x] Outcome: no-op when `window` or `gtag` is undefined - `events.ts:128-130` and `:141-143`. Mutation: `gtag`
  guard disabled -> `does not throw when window.gtag is undefined` fails (1 failed | 9 passed); restored. The
  `window`-absent branch has no test (finding 1).
- [x] Test first: no call without consent - `events.test.ts:75-81`.
- [x] Test first: no throw without `window.gtag` - `events.test.ts:83-88`.
- [x] Test first: correct call with consent - `events.test.ts:90-97`, plus `checklist_copy` with `{}` at `:99-105`.
- [x] Test first: type-level test that a wrong payload does not compile - `events.test.ts:127-155`
  (`expectTypeOf`, `.not.toExtend`). Mutation: `size_pick` mapped to `TabViewEventParams` -> `npx tsc --noEmit` in
  `apps/web` reports 3 errors (TS2353 at `:87`, TS2344 at `:138`, TS2554 at `:144` of `events.test.ts`); restored. `apps/web/tsconfig.json`
  includes all of `src`, so `pnpm typecheck` covers the file.
- [x] Done when: tests pass - see re-runs below.
- [x] Red seen: with `events.ts` moved aside, Vitest fails with
  `Failed to resolve import "./events" from "src/analytics/events.test.ts"`; restored byte-identical (`cmp`).

**Re-run by the reviewer:**
- `cd apps/web && npx vitest run src/analytics/events.test.ts` -> `Tests 10 passed (10)`
- `pnpm --filter @modular-house/web typecheck` -> clean (`tsc --noEmit && tsc --noEmit -p tsconfig.node.json`)
- `pnpm --filter @modular-house/web lint` -> clean (`--max-warnings 0`)
- After all mutations and probes, `git status --short` was empty.

**Typing audit:** `any` found: none in code (the only hits for
`git diff fa88b89 81b0581 | grep -nE "\bany\b|as unknown as|@ts-(ignore|expect-error)"` are the English word "any"
in a test title and prose in the change log and script note). No `as` casts, `@ts-ignore`, `@ts-expect-error` or
non-null `!`. `unknown` uses: none added (the `gtag: (...args: unknown[]) => void` signature is pre-existing, in
`apps/web/src/types/google-analytics.d.ts`). The test doubles are typed against the real interfaces
(`vi.mocked(hasAnalyticsConsent)`, `vi.fn<Window['gtag']>()`); `Reflect.deleteProperty` removes `gtag` without a cast.

**Deviations judged:**
- `expectTypeOf(...).not.toExtend` in place of a `@ts-expect-error` call: accepted. The task asks for an `expectTypeOf`
  test, "Typing rules" forbids `@ts-expect-error`, and the mutation above shows the assertions do fail `tsc`.
- `ChecklistCopyEventParams = Record<string, never>` (alias, not interface): accepted. An empty interface is
  structurally `{}` and would accept any non-nullish value; the alias admits only an empty object, which is the
  plan's "none". It is still a named, exported payload type, not an inline object.
- Extra test for call-time consent: accepted; it also catches a cached-consent regression (fails under the gate
  mutation).
- Payload ids typed `string`, not `BuildPartId`: accepted. Plan section "5. Analytics" names fields, not types;
  keeping `events.ts` free of `@modular-house/ui` keeps the adapter page-agnostic, and `BuildPartId` values assign to
  `string` when T22 wires the callbacks.

**Document references:** the headers of `events.ts` and `events.test.ts` cite `specs/014-info-page/plan.md`, section
"5. Analytics" and section "Design Principles", item 1, and `specs/014-info-page/implementation-script.md`, section
"Worklist", task T21; the change log names documents with directory and section. The note under the ticked box
cites `T21-analytics-adapter/change-log.md`, relative to the script's own folder: acceptable.

**Diff audit:** `git diff --name-only fa88b89 81b0581` lists 4 files (`apps/web/src/analytics/events.ts`,
`apps/web/src/analytics/events.test.ts`, `specs/014-info-page/T21-analytics-adapter/change-log.md`,
`specs/014-info-page/implementation-script.md`); each is named in the change log or is the ticked box: yes.
Dependency or lockfile changes: none.

**Findings:**
1. `apps/web/src/analytics/events.ts:128-130`, nit - the `typeof window === 'undefined'` branch (the prerender /
   server-side no-op the plan calls out) is not exercised by any test; the suite runs in jsdom only. Fix asked: add a
   case that stubs `window` as undefined (e.g. `vi.stubGlobal('window', undefined)`, then `vi.unstubAllGlobals()`)
   and asserts no throw and no `hasAnalyticsConsent` call, or a short note that prerender coverage comes from the
   route tests.
2. `apps/web/src/analytics/events.ts:126`, nit - when `K` is a union (a name held in a variable typed
   `'tab_view' | 'size_pick'` or `AnalyticsEventName`), `AnalyticsEventMap[K]` is the union of payloads, so
   `trackEvent(name, { size: 'x' })` compiles even when `name` is `'tab_view'`. Probed: a scratch file with
   `declare const m: 'tab_view' | 'size_pick'; trackEvent(m, { size: 'x' });` passed `tsc --noEmit` (file removed).
   All call sites planned for T22 pass literal names, so nothing is mis-sent today. Fix asked (optional): either
   accept and document it in the `trackEvent` JSDoc, or tighten with a distributive rest-tuple signature, e.g.
   `trackEvent<K extends AnalyticsEventName>(...args: { [P in K]: [name: P, params: AnalyticsEventMap[P]] }[K])`.
