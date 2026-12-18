# Review log: T11 `useCurrentLayer`

## 2026-12-18 - T11 (baseline: 0f94f99, reviewed: 6ca195a; re-review of the FAIL at f43433f)

T11 - PASS-WITH-NITS - blocking findings 1 and 2 are fixed. Observer entries and a frame-throttled scroll listener now only trigger a live measurement of every heading against the edge, so jumps in either direction give the right layer, and the real-observer test now covers them. Two claims are still untested: the per-measurement edge and the cancelled frame on unmount.

**Done when, line by line:**
- [x] tests pass - `Tests  12 passed (12)`, three further runs also 12/12 (no flakes). The Outcome line ("last one whose heading has passed that edge") now holds after jumps. The real-observer case (`useCurrentLayer.test.tsx:322-338`) waits for the first reports and two animation frames. It then jumps to `a3:2`, steps to `a5:4` and jumps back to `a1:0`, which is the scenario of the earlier repro of finding 1.

**Re-run by the reviewer:** `timeout 280 npx vitest run --project unit src/components/LayerExplorer/useCurrentLayer.test.tsx` (in `packages/ui`) -> `Tests  12 passed (12)`. Re-run three more times: 12/12 each time.
- Previous hook (`git show f43433f:.../useCurrentLayer.ts`) put in place -> `Tests  6 failed | 6 passed (12)`, matching the change log. The failing cases are the scrolling-back case, the jump case, scroll without entries, end of list, unmount listener and the real-observer case.
- Mutations, each restored with `git checkout`:
  - `<=` in place of `<` at the edge -> 2 failed (the exact-edge case and end of list). Finding 4 is fixed.
  - scroll listener removed -> 1 failed (`re-measures on scroll even when the observer reports nothing`)
  - end-of-list rule dropped -> 1 failed
  - `removeEventListener` dropped from cleanup -> 1 failed
  - `disconnect` dropped from cleanup -> 2 failed
  - edge measured once per effect instead of on each measurement -> all 12 pass (survives; finding 1 below)
  - `cancelAnimationFrame` dropped from cleanup -> all 12 pass (survives; finding 2 below)
- `pnpm --filter @modular-house/ui lint` -> exit 0, no warnings. `pnpm --filter @modular-house/ui typecheck` -> `tsc --noEmit` clean.
- The `__screenshots__/` folder left by the failing runs was deleted. The tree is clean apart from this log.

**Typing audit:** `any` found: none. On `git diff 0f94f99 6ca195a -- packages/`, the grep for `\bany\b|as unknown|@ts-|\bas [A-Za-z]|eslint-disable` and for postfix `!` matches only comment and test-name prose (diff lines 12, 28, 152, 205, 260, 378, 387, 398). There are no `as` casts, no non-null `!` and no eslint-disable. `unknown` uses: none. The options and result interfaces are unchanged and follow "Typing rules".

**Diff audit:** `git diff --name-only 0f94f99 6ca195a` lists 6 files: `useCurrentLayer.ts`, `useCurrentLayer.test.tsx`, `packages/ui/src/index.ts`, `T11-use-current-layer/change-log.md`, `T11-use-current-layer/review-log.md` (the previous review commit) and `implementation-script.md`. The fix commit itself (`git diff --name-only f43433f 6ca195a`) touches 4 files, and each is named in the new change-log entry: yes. Dependency or lockfile changes: none. In the implementation script, only T11's two-line `> note:` changed. It is still directly under T11's "Done when" and before T12, and the T11 box is still `[x]`. Its wording ("positions and edge measured live on each observer entry and scroll frame") matches the code.

**Other checks (no finding):**
- React:
  - StrictMode's double effect removes the first observer, listener and pending frame, then builds fresh ones.
  - A pending rAF is cancelled in cleanup, so no measurement runs after unmount. React 18 would ignore the late setState anyway.
  - `measure` closes over `key`, `headings` and `lastCard` of its own effect run and is not reused across runs, so there is no stale closure. `panelRef` is read at call time.
  - The functional setState returns `previous` when nothing changed, so a scroll frame with no change does not re-render.
- Performance: each scroll frame does one `getComputedStyle` and one `getBoundingClientRect` on the panel, N heading rects and one last-card rect. These are reads only, with no interleaved writes, so there is at most one layout per frame. This is acceptable for about 10 headings. The listener is passive and throttled to one measurement per frame.
- The fix for finding 3 (the n-1 skip) is in the header at `useCurrentLayer.ts:18-20`. The fix for finding 5 (the live edge) is at `:10-12`, and the trigger-only root margin is recorded in the change-log deviation. A real IntersectionObserver delivers initial notifications, so a deep-linked load is measured on mount. Without IntersectionObserver (inert observer), the first measurement waits for the first scroll. That is acceptable for the fallback.
- Headers and comments name the document, its directory and the section, and are factual and impersonal.

**Deviations judged:**
- The scroll listener beside the observer: accepted. It was asked for in the previous review, and the observer alone cannot report jumps.
- The root margin keeps its creation-time value: accepted. It now only decides when the observer triggers, and the scroll listener covers scrolling.

**Findings:**
1. `packages/ui/src/components/LayerExplorer/useCurrentLayer.ts:10-12, 197` - nit. The header claims the edge is "measured afresh on every measurement, so a panel that changes height ... is followed", but no test checks it. Moving `measurePanelEdge` out of `measure()` (measured once per effect) keeps all 12 tests green. Add a case that changes the panel height (or sticky `top`) after mount, triggers, and expects the layer computed against the new edge. Also note that nothing triggers on a resize with no scroll, unless a target happens to cross an observer threshold. T12 or T13 may still want a resize trigger.
2. `packages/ui/src/components/LayerExplorer/useCurrentLayer.test.tsx:292-302` - nit. `disconnects on unmount and stops measuring on scroll` only checks that some `scroll` listener was removed. It does not check that it was the hook's handler, or that a pending frame is cancelled: dropping `cancelAnimationFrame` from cleanup survives. Either scroll before `unmount()` and assert that `cancelAnimationFrame` was called (or that no measurement follows), or rename the test to what it checks. The test is also declared `async` with no `await`.
3. `packages/ui/src/components/LayerExplorer/useCurrentLayer.ts:62` - nit. The JSDoc "Fields of an IntersectionObserver entry that the hook reads" is stale, because the hook now reads no entry field (the callback ignores its argument). Keeping the exported `LayerObserverEntry` / `LayerObserverCallback` types is reasonable: they keep the factory signature compatible with IntersectionObserver and with fake observers. Reword the comment to say that entries are triggers only, or narrow the type in a later task if no consumer needs the fields.

## 2026-12-18 - T11 (baseline: 0f94f99, reviewed: eca4293)

T11 - FAIL - lifecycle, typing and the fake-observer rules are sound, but the hook keeps a stale "passed" set: a heading that jumps across the edge without an observer entry is never recorded (or never cleared), so a jump or fast scroll leaves the wrong layer current. The real-observer test passes only because its scroll happens before the first notifications arrive.

**Done when, line by line:**
- [ ] tests pass - the 9 committed tests pass (`Tests  9 passed (9)`), but the behaviour in the Outcome line ("Current layer is the last one whose heading has passed that edge") does not hold in Chromium after a scroll jump (see finding 1). The "one test uses the real `IntersectionObserver` in Chromium with a scrolled fixture" line is met in letter only (see finding 2).

**Re-run by the reviewer:** `timeout 280 npx vitest run --project unit src/components/LayerExplorer/useCurrentLayer.test.tsx` (in `packages/ui`) -> `Tests  9 passed (9)`.
- `useCurrentLayer.ts` moved aside -> `Failed to import test file` (no tests run), as the change log says.
- Mutations, each restored with `git checkout`:
  - fixed `0` edge in place of `rootBounds?.top ?? edge` -> 4 failed (incl. the real-observer test)
  - end-of-list rule dropped -> 1 failed
  - `disconnect` dropped from cleanup -> 2 failed
  - `[layerIds]` in place of `[key]` -> 1 failed
  - card observed instead of heading -> 4 failed
  - sticky `top` ignored in the edge -> 1 failed (`-300px` vs `-364px`)
  - key check dropped from the returned index -> 1 failed
  - hook always returns index 2 -> 5 failed (the real-observer test included, at its `a1:0` poll)
  - `<=` in place of `<` at the edge -> all 9 pass (survives; finding 4)
- Reviewer scratch tests (temporary file, since deleted), same fixture as the committed real test (sticky panel, top 0, height 100; 300px cards; 800x600):
  - two animation frames waited after render (so the initial notifications are delivered), then `scrollTo` the third heading 50px from the top -> `expected 'a2:1' to be 'a3:2'`.
  - scroll down in 100px steps until the fifth heading is 50px from the top (`a5:4`, correct), then `scrollTo(0, 0)` -> still `a5:4`; expected `a1:0`.
- `pnpm --filter @modular-house/ui lint` -> exit 0, no warnings. `pnpm --filter @modular-house/ui typecheck` -> `tsc --noEmit` clean.

**Typing audit:** `any` found: none. The grep for `\bany\b|as unknown as|@ts-(ignore|expect-error)|\bas [A-Za-z]|eslint-disable` matches only comment and test-name prose (diff lines 12, 197, 311). There are no `as` casts and no non-null `!` in the diff. `unknown` uses: none. The exported options and result interfaces follow "Typing rules". `LayerObserverOptions` duplicating part of `IntersectionObserverInit` is acceptable as recorded.

**Diff audit:** `git diff --name-only 0f94f99 eca4293` lists 5 files: `useCurrentLayer.ts`, `useCurrentLayer.test.tsx`, `packages/ui/src/index.ts`, `T11-use-current-layer/change-log.md` and `implementation-script.md`. Each is named in the change log: yes. Dependency or lockfile changes: none. In the implementation script, only the T11 box changed and a two-line `> note:` was added directly under T11's "Done when", before T12. Its format matches the notes for T07 to T10 (checked against `git show 0f94f99:specs/014-info-page/implementation-script.md`).

**Other checks (no finding):** The `[key]` dependency is safe: the effect's closure holds an array with the same contents as any later array that has the same key. `panelRef` is stable, and the factory is read through a ref. StrictMode's double effect disconnects the first observer and builds a fresh `passed` set. No callbacks arrive after cleanup, so there is no setState after unmount. When `rootBounds` is null, the code falls back to the measured edge. A card with no heading observes the card itself, and the last card is not observed twice. Duplicate ids are a data error: `getElementById` returns the first card, so the later index wins in the map. That is tolerable. The file headers name the document, its directory and the section (`specs/014-info-page/plan.md`, section "3.3 New hooks"; `implementation-script.md`, section "Worklist", task T11). Comments are factual and impersonal.

**Deviations judged:**
- Options object instead of the plan's positional signature: accepted (the task text asks for options).
- "End of list" means the last card is entirely inside the area below the edge (ratio 1). This is acceptable and documented. Consequence: when cards are shorter than about half of the area below the panel, the last card becomes fully visible while layer n-1's heading is still below the edge, so the current layer jumps from n-2 to n and n-1 never becomes current (and never gets a `layer_view`). This is worth stating for T13 and the owner. It is not blocking.
- The edge is measured only when the observer is created: acceptable as a documented limitation for now. The panel height differs by breakpoint (plan section "3.4 Responsive layout": about 370px on a phone), so a resize or rotation across 640px or 1024px keeps a wrong root margin until the part changes. T12 or T13 should re-create the observer when the panel is resized (for example a `ResizeObserver` feeding an `edge` value into the effect key).
- Empty list returns `{ currentLayerId: null, index: -1 }`: accepted.

**Findings:**
1. `packages/ui/src/components/LayerExplorer/useCurrentLayer.ts:192-211` - blocking.
   - The `passed` set changes only when the observer delivers an entry for a heading. With thresholds `[0, 1]`, a heading that goes straight from below the viewport to above the edge produces no entry: it is "not intersecting" both before and after. The same is true for a heading that goes from above the edge to below the viewport. Such a heading is never added to, or never removed from, `passed`.
   - Reproduced in Chromium: after a stepped scroll to `a5:4`, `scrollTo(0, 0)` leaves `a5:4`. A jump that puts the third heading above the edge reports `a2:1`.
   - This affects Home/End, scrollbar drags, in-page anchor jumps, deep links into a part, and fast flings. The wrong layer then drives the panel drawing, "Now reading", the progress bar and `layer_view` (T09, T12, T13).
   - Fix asked: recompute from geometry rather than from entry deltas. On every callback, take `getBoundingClientRect().top` of every observed heading (and the last card's visibility) against the edge, using `rootBounds.top` from the batch when present. Optionally add a passive, rAF-throttled `scroll` listener as well. Keep the fake-observer tests working by reading geometry from the DOM targets, or by letting the fake entries stand in for all targets.
2. `packages/ui/src/components/LayerExplorer/useCurrentLayer.test.tsx:254-272` - blocking (test gap that hides finding 1). The real-observer test calls `scrollTo` right after the synchronous `a1:0` poll, before the observer's initial notifications are delivered. So it checks only the first report, not a scroll. Fix asked: wait for the first notifications (for example two animation frames) before scrolling. Then add a jump-back case: reach a later layer, `scrollTo(0, 0)`, and expect the first layer.
3. `packages/ui/src/components/LayerExplorer/useCurrentLayer.ts:14-16` - nit. Document the end-of-list side effect in the header so that T13 knows about it: with short cards, layer n-1 can be skipped.
4. `packages/ui/src/components/LayerExplorer/useCurrentLayer.ts:198` - nit. The strict `<` at the edge is untested: the `<=` mutation survives. Add a fake entry exactly at `EDGE_TOP` and assert that it has not passed (or assert the inclusive rule, whichever is intended).
5. `packages/ui/src/components/LayerExplorer/useCurrentLayer.ts:36-37` - nit. The edge is not re-measured on a panel resize. This is acceptable for now, but T12 or T13 should own a resize re-measure (see "Deviations judged").
