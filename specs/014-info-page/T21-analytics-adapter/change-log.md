# Change log: T21 Typed analytics adapter

## [2026-12-18T21:34:38+00:00] - feat(web): add the typed consent-gated analytics event adapter

**Outcome sought:** `apps/web/src/analytics/events.ts` exports `AnalyticsEventMap` (event name to payload
interface: `tab_view { tab }`, `layer_view { tab; layer }`, `reached_end { tab }`, `size_pick { size }`,
`quote_click { size }`, `checklist_copy` with an empty payload) and
`trackEvent<K extends keyof AnalyticsEventMap>(name: K, params: AnalyticsEventMap[K]): void`. It calls
`window.gtag('event', name, params)` only with consent, and does nothing when `window` or `gtag` is
undefined.
**Sources:** `specs/014-info-page/plan.md`, section "5. Analytics" (event table);
`apps/web/src/analytics/consent.ts` (`hasAnalyticsConsent`); `apps/web/src/types/google-analytics.d.ts`
(`Window['gtag']`); `specs/014-info-page/implementation-script.md`, section "Worklist", task T21, and
section "Typing rules".

### Red
- Test: `apps/web/src/analytics/events.test.ts` - all cases (module did not exist)
- Failure seen: `Error: Failed to resolve import "./events" from "src/analytics/events.test.ts". Does the file exist?`

### Green
- Files changed: `apps/web/src/analytics/events.ts` (new: payload interfaces, `AnalyticsEventMap`,
  `AnalyticsEventName`, `trackEvent`), `apps/web/src/analytics/events.test.ts` (new: runtime and
  type-level tests)
- Passing run: `npx vitest run src/analytics/events.test.ts` (in `apps/web`) -> `Tests 10 passed (10)`

### Checks
- `pnpm --filter @modular-house/web test:run` -> `Test Files 77 passed (77)`, `Tests 669 passed (669)`
- `pnpm --filter @modular-house/web lint` -> no output (0 warnings)
- `pnpm --filter @modular-house/web typecheck` -> no errors (both `tsconfig.json` and
  `tsconfig.node.json`)
- Type-level test check: with `size_pick` temporarily mapped to `TabViewEventParams`, `tsc --noEmit`
  reported 3 errors in `events.test.ts`; restored, it is clean again.

### Deviations
- The type-level tests use `expectTypeOf(...).not.toExtend<...>()` instead of a `@ts-expect-error`
  call with a wrong payload, because section "Typing rules" forbids `@ts-expect-error`. The assertions run
  under `pnpm typecheck` (`apps/web/tsconfig.json` includes all of `src/`), not under Vitest.
- `ChecklistCopyEventParams` is a type alias, `Record<string, never>`, not an interface. An empty
  interface accepts any object, so it would not reject a stray property; the alias admits only `{}`.
- One extra test (beyond the four named): consent is read at call time, so a banner choice made after
  page load applies to the next event.
- Payload ids are typed `string`, not `BuildPartId`, so `events.ts` does not depend on
  `@modular-house/ui`.

### Open for the owner
- none
