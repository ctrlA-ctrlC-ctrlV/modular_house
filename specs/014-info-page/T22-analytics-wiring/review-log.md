# Review log: T22 Wire analytics on the page

## 2026-12-18 - T22 (baseline: 857c037, reviewed: a7a00fe)

T22 - PASS-WITH-NITS - `HowWeBuild.tsx` passes six module-scope wrappers around `trackEvent` to the existing callback
props of `LayerExplorer`, `BuilderChecklist` and `SizeQuotePicker`; the five wiring tests fail when the wiring is
removed and the isolation scan fails when a UI file gains `gtag`. Two minor findings: the PromoBanner exemption is
whole-file rather than `dataLayer`-only, and the `layer_view` payload mapping has no test.

**Done when, line by line:**
- [x] Outcome: thin callbacks from T21 passed to `LayerExplorer` - `apps/web/src/routes/HowWeBuild.tsx:118-130`
  (`trackTabView`, `trackLayerView`, `trackReachedEnd`) wired at `:281-287` (props at `:284-286`) to `onTabChange`, `onLayerView`,
  `onReachedEnd`. Parameter types match the props in `packages/ui/src/components/LayerExplorer/LayerExplorer.tsx:103-113`
  (`BuildPartId`, `LayerViewEvent`).
- [x] Outcome: callback passed to `BuilderChecklist` - `trackChecklistCopy` (`HowWeBuild.tsx:132-139`, function at `:137`) to `onCopy`
  (`:304`). `onCopy` fires only after a successful copy (`BuilderChecklist.tsx:95-100`, `:165-179`), which matches
  "Copy the Checklist" in plan section "5. Analytics". The ignored `ChecklistCopyResult` argument is assignable
  because the wrapper takes no parameters.
- [x] Outcome: callbacks passed to `SizeQuotePicker` - `trackSizePick` to `onSizePick` (`:326`); `trackQuoteClick` is
  called first in `handleQuoteRequest` (`:193-200`, call at `:195`), the existing `onQuoteRequest` handler, so the quote click is
  recorded before the form opens.
- [x] Outcome: payloads follow plan section "5. Analytics" - `tab_view {tab}`, `layer_view {tab, layer}`,
  `reached_end {tab}`, `size_pick {size}`, `quote_click {size}`, `checklist_copy {}`; every call is type-checked
  against `AnalyticsEventMap` (`apps/web/src/analytics/events.ts:100`).
- [x] Outcome: no UI package file mentions `gtag`, `dataLayer` or `trackEvent` - `grep -rn "dataLayer|gtag|trackEvent"
  packages/ui/src` returns only `PromoBanner.tsx` and `PromoBanner.test.tsx` (feature 011, pre-existing; see
  "Deviations judged").
- [x] Test first: tab click sends `tab_view` - `apps/web/src/test/routes/how-we-build.test.tsx`, "sends tab_view with
  the part id when another explorer tab is selected".
- [x] Test first: size pick and quote click send their events - "sends size_pick with the size id ...", "sends
  quote_click with the picked size id ...", plus "sends quote_click for the default size when no size was picked".
- [x] Test first: copy sends `checklist_copy` - "sends checklist_copy with an empty payload once the checklist is
  copied" (Clipboard API stubbed on `navigator`, removed in `afterEach` with `Reflect.deleteProperty`).
- [x] Test first: grep test asserts `packages/ui/src` has no `gtag` or `dataLayer` - section "UI PACKAGE ISOLATION";
  it also asserts the scanned tree contains the three page components, so an empty or wrong root cannot pass silently.
- [x] Done when: tests pass - see re-runs below.
- [x] Wiring tests fail when the wiring is reverted: removed the five callback props and the `trackQuoteClick` call
  from `HowWeBuild.tsx`, ran the file -> `5 failed | 14 passed (19)` (all five event tests; "sends nothing on first
  render" and the scan pass, as expected); restored with `git checkout`.
- [x] Isolation scan fails on a new mention: appended `// window.gtag` to
  `packages/ui/src/components/LayerExplorer/LayerExplorer.tsx` -> `1 failed | 18 passed (19)`, received
  `["components/LayerExplorer/LayerExplorer.tsx"]`; restored with `git checkout`.

**Re-run by the reviewer:**
- `cd apps/web && npx vitest run src/test/routes/how-we-build.test.tsx` -> `Tests 19 passed (19)`
- `pnpm --filter @modular-house/web typecheck` -> exit 0 (`tsc --noEmit && tsc --noEmit -p tsconfig.node.json`)
- `pnpm --filter @modular-house/web lint` -> exit 0 (`--max-warnings 0`)
- After both mutations, `git status --short` was empty.

**Typing audit:** `any` found: none in code. The two hits for
`git diff 857c037 a7a00fe | grep -nE "\bany\b|as unknown as|@ts-(ignore|expect-error)"` are prose: "any new file" in
the change log and the unchanged T21 note context line in the script. No `as` casts, `@ts-ignore`,
`@ts-expect-error` or non-null `!` added. `unknown` uses: none. The test double is typed against the real adapter
(`vi.mocked(trackEvent)`), and the clipboard stub uses `vi.fn<(text: string) => Promise<void>>()`.

**Diff audit:** `git diff --name-only 857c037 a7a00fe` lists 4 files (`HowWeBuild.tsx`, `how-we-build.test.tsx`,
`T22-analytics-wiring/change-log.md`, `implementation-script.md`); each is named in the change log: yes (the
script tick is the commit rule's required box). Dependency or lockfile changes: none. No file under `packages/ui`
changed.

**Deviations judged:**
- PromoBanner exemption in the isolation scan: accepted. `PromoBanner.tsx` and its test pushed to `window.dataLayer`
  before this feature (011-sales-discount). Plan section "Design Principles", item 1 says the UI package has no
  knowledge of `dataLayer`, so the pre-existing code conflicts with the plan, but moving PromoBanner behind a
  callback would change a shipped component outside the worklist (`implementation-script.md`, section "Rules",
  first and last bullets). The exemption is named by path, explained in the test, and raised under "Open for the
  owner". See finding 1 for its breadth.
- `layer_view` and `reached_end` not tested at page level: accepted. The task's "Tests first" line names only
  `tab_view`, size pick, quote click and `checklist_copy`. The firing rules are covered in the UI package
  (`packages/ui/src/components/LayerExplorer/LayerExplorer.test.tsx:271` "calls onLayerView with the part and
  layer after 1000ms, once per layer" and `:292` "calls onReachedEnd once per part ..."). See finding 2.
- Scan keeps only regular files (directories named `*.test.tsx` under `__screenshots__`): accepted, correct.
- Wrappers at module scope instead of `useCallback`: accepted; they close over nothing, so identity is stable and
  the extension point (one event plus one wrapper) is consistent with the Open-Closed rule.

**Findings:**
1. `apps/web/src/test/routes/how-we-build.test.tsx`, `PRE_EXISTING_TRANSPORT_FILES` and the offenders filter - nit.
   The two PromoBanner files skip the whole scan, so a later `gtag` or `trackEvent` mention in `PromoBanner.tsx`
   would pass unnoticed. Suggested fix: exempt only `dataLayer` for those files (scan them with
   `/\b(gtag|trackEvent)\b/`), so the exemption covers exactly the pre-existing behaviour.
2. `apps/web/src/routes/HowWeBuild.tsx:123-125` (`trackLayerView`) - nit. It is the only wrapper that maps two
   fields of the same type (`tab: event.partId`, `layer: event.layerId`); a swap would compile and no test would
   catch it. Not required by the task text. Suggested fix, if wanted: a page test that mocks `LayerExplorer` to
   invoke `onLayerView`/`onReachedEnd` directly, or a manual GA DebugView check as listed under "Open for the owner".
