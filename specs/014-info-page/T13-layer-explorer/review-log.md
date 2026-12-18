# Review log: T13 `LayerExplorer`

## 2026-12-18 - T13 (baseline: 9b41566, reviewed: 8c034f7)

T13 - FAIL - composition, tab change, analytics callbacks, preload, sticky offsets, phone order and stories are sound and well tested, but a deep link to a layer (`#<layer id>`) scrolls its card to the reading edge and leaves the previous layer current, so the panel, "Now reading" and `onLayerView` report the wrong layer.

**Done when, line by line:**
- [ ] Tests pass - the committed tests pass (`Tests  15 passed (15)` for `LayerExplorer.test.tsx`, `21 passed` for
  `LayerPanel.test.tsx`, `9 passed` for the stories), but the deep-link scroll that T13 adds does not give the
  behaviour its header promises (finding 1). The test for it checks only that `scrollIntoView` was called.
- [x] Tab change resets to layer 1 and calls `onTabChange` once - `LayerExplorer.test.tsx:176-191`; the mutation
  that removes the active-tab guard fails it. Reset from a later layer is not tested (finding 3); reviewer scratch
  test confirms the behaviour (current `f4`, click Wall -> `w1` at once, explorer top at 64px after the jump).
- [x] `#roof` on mount opens Roof - `LayerExplorer.test.tsx:217-224`.
- [x] Each callback's payload type and count - `onLayerView({ partId, layerId })` after 1000ms once
  (`:239-258`), `onReachedEnd(partId)` once per part (`:260-286`), `onTabChange(partId)` (`:176-191`). Payloads
  match plan section "5. Analytics".
- [x] Preload `<link>` for the next drawing - `:290-323` (next SVG, follows the tab, AVIF candidates with
  `type="image/avif"`, nothing on the last layer).
- [x] Phone layout order at 390px - `:158-172` (intro is the first child of the tab panel, above the first card,
  hidden at 1440px).
- [x] Stories for each part at 1440, 834 and 390 - nine stories in `LayerExplorer.stories.tsx:159-167`. The
  custom presets use the Storybook 10 API (`parameters.viewport.options`, `globals.viewport.value`); the
  Storybook Vitest addon reads both (`setViewport` in `@storybook/addon-vitest/dist/vitest-plugin/test-utils.js`
  merges `viewportsParam.options` and calls `page.viewport`), so the widths apply in the test run too.

**Re-run by the reviewer:**
- `timeout 280 npx vitest run --project unit src/components/LayerExplorer/LayerExplorer.test.tsx src/components/LayerPanel/LayerPanel.test.tsx`
  (in `packages/ui`) -> `Tests  36 passed (36)`. Explorer file run 3 more times -> `15 passed (15)` each time.
- `timeout 280 npx vitest run --project storybook src/components/LayerExplorer` -> `Tests  9 passed (9)`.
- Full unit project -> `Test Files  17 passed (17)`, `Tests  187 passed | 1 skipped (188)`.
- `LayerExplorer.tsx` moved aside -> `Failed to import test file`, `Tests  no tests`. Restored.
- Mutations, each restored with `git checkout`:
  - active-tab guard removed (`onTabChange` for the active tab) -> 1 failed
  - `behavior: 'smooth'` -> 1 failed
  - always jump -> 1 failed ("does not scroll when the explorer is still below the sticky offset")
  - `onReachedEnd` every time -> 1 failed
  - preload the current instead of the next layer -> 3 failed
  - phone intro `display: block` dropped -> 1 failed
  - phone `--layer-panel-sticky-top` rule dropped -> 1 failed
  - `ref={panelRef}` not passed to `LayerPanel` -> 1 failed (the jump test)
  - `forwardedRef.current = element` dropped in `LayerPanel` -> 1 failed (`LayerPanel.test.tsx` ref test)
  - deep-link `scrollIntoView` removed -> 1 failed
  - phone offset hard-coded to `56px` instead of `stickyTopOffset.phone` -> all 15 pass (survives; finding 2)
- Reviewer scratch test (temporary file in `LayerExplorer/`, since deleted):
  - `renderToString(<LayerExplorer .../>)` does not throw. It emits `id=":R0:layers"`,
    `aria-labelledby=":R0:layers-tab-foundation"` and
    `<link rel="preload" as="image" imageSrcSet="..." imageSizes="..." type="image/avif"/>`. React 18.3 writes the
    camelCase names, but HTML attribute names are case-insensitive, so the parser stores `imagesrcset` /
    `imagesizes`; no React warning in the client run.
  - Hash `#w3` on mount (1440x900): card top 573 = panel bottom 573 = `--layer-explorer-scroll-offset` (so the
    panel publishes the offset before the explorer's effect scrolls; child effects run first). The `h3` is at 605
    (card padding 32px), below the edge, so the current layer stays `w2` (polled for 1s). Same at 390x844 (card
    and panel bottom at 441, current `w2`).
  - `<StrictMode>` with `#w4`: `onReachedEnd` called once (`wall`); one tab click -> `onTabChange` once.
- Untracked `__screenshots__/` folders written by failing runs (in `LayerExplorer/` and `LayerPanel/`) were
  deleted; no tracked screenshot folder touched. Tree clean apart from this log.
- `pnpm --filter @modular-house/ui lint` -> exit 0, no warnings. `pnpm --filter @modular-house/ui typecheck` ->
  `tsc --noEmit` clean.

**Typing audit:** `any` found: none. `unknown` uses: none. The grep for
`\bany\b|\bunknown\b|as unknown as|as const|@ts-(ignore|expect-error)|\bas [A-Za-z]|eslint-disable` matches only
English prose in comments, test names and the change log. No `as` casts and no non-null `!` in the diff.
`StyleWithCustomProperties` (`CSSProperties & Record<\`--${string}\`, string>`) types the inline custom
properties without a cast. `LayerExplorerProps`, `StickyTopOffset`, `LayerViewEvent` and
`LayerIllustrationPreload` are exported interfaces with JSDoc on every member and `@default` on the optional
props. Test doubles are `vi.fn<(...) => void>()` typed against the callback signatures.

**Diff audit:** `git diff --name-only 9b41566 8c034f7` lists 9 files: `LayerExplorer.{tsx,css,stories.tsx,test.tsx}`,
`LayerPanel.tsx`, `LayerPanel.test.tsx`, `packages/ui/src/index.ts`, `implementation-script.md` and
`T13-layer-explorer/change-log.md`. Each is named in the change log: yes. Dependency or lockfile changes: none. In
the implementation script only the T13 box changed and a two-line `> note:` sits directly under T13's "Done
when", before "Phase 3", in the same form as T07 to T12.

**Deviations judged:**
- `LayerPanel` gains `forwardRef`: accepted. A ref is an optional prop with no default effect; no page uses
  `LayerPanel` yet (new in T12, same feature), and the regression test exists. The public type changes from
  `React.FC` to a `ForwardRefExoticComponent`, which is compatible for every caller. The callback-ref branch is
  untested (finding 5).
- `getLayerIllustrationPreload` shared and exported: accepted. The `<source type="image/avif">` now takes its
  `srcSet` from it, so the preload and the renderer cannot drift. The T12 finding about the `image/webp` source
  for non-WebP srcSets is unchanged and not made worse.
- Preload as a `<link rel="preload" as="image">` in the section: accepted (`preload` is body-ok; it reaches the
  prerendered HTML; `imagesrcset`/`imagesizes`/`type` are correct after parsing). With a custom
  `renderIllustration` the preload may be unused; recorded.
- Jump only when the explorer's top is above the sticky top: accepted. Above the explorer the panel is already
  in place, and not moving the page is the less surprising choice. `behavior: 'instant'` is tested.
- Optional `tabsAriaLabel` and `className`: accepted, defaults leave behaviour unchanged.
- `onTabChange` only for selections by the reader, not for the hash on mount: accepted (plan section "5.
  Analytics", `tab_view` "fires on tab change").
- Part summary as the first child of the tab panel, before the `ol`, not an `li`: accepted. It is visually the
  first item of the list (plan section "3.4 Responsive layout") and keeps the `ol` to layers only. Leaving out the
  canvas hint is recorded.
- T10 and T11 carry-overs (hash read on mount only and written past the router; n-1 skip with short cards):
  recorded in the file header and in "Open for the owner". Accepted.
- Custom viewport presets: accepted; they work in Storybook 10 and in the Vitest addon (see above).

**Other checks (no finding):**
- WAI-ARIA: one `role="tabpanel"` whose id every tab names in `aria-controls`, labelled by the selected tab's id
  (`getLayerTabId`). The `useId` colons are valid in id and IDREF values; no CSS selector uses them.
- React: callbacks read through `latestRef`, refreshed in an effect declared before the `onReachedEnd` effect, so
  the same commit sees the latest callback. `reachedEndRef` keeps StrictMode's double effect from firing twice.
  Effect order is right for the deep link: the panel (child) writes `--layer-explorer-scroll-offset` before the
  explorer (parent) scrolls. `handleSelect` measures before the list swaps; the root's top does not depend on the
  list, so the jump is exact (explorer top 64 after the click).
- CSS: list padding 70 / 40 / 20px matches the panel's padding at each breakpoint (`LayerPanel.css:43, 231,
  256`); sticky top 64 / 56 via `--layer-panel-sticky-top`.
- Headers: purpose, layout, architecture, extension points and sources in `LayerExplorer.tsx`; CSS header names
  `specs/014-info-page/plan.md`, section "3.4 Responsive layout". Comments are factual and impersonal.

**Findings:**
1. `packages/ui/src/components/LayerExplorer/LayerExplorer.tsx:201-206` - blocking. `scrollIntoView({ block:
   'start' })` puts the card's top exactly at the reading edge (`scroll-margin-top` = sticky top + panel height,
   T08), but `useCurrentLayer` counts a layer as passed only when its heading is strictly above the edge, and the
   heading sits 32px below the card's top. Result, reproduced at 1440x900 and 390x844: a deep link to `#w3` shows
   `w3` at the top of the list while the panel drawing, "Now reading", the progress bar and, after 1s,
   `onLayerView` all report `w2`. The same applies to any in-page anchor to a card. The test at
   `LayerExplorer.test.tsx:226-235` checks only the `scrollIntoView` call. Fix asked: make the linked layer
   current after the scroll (for example scroll so its heading lands just above the edge, or align
   `scroll-margin-top` with the rule the hook uses), and add a test that a layer hash for a non-first, non-last
   layer makes that card current (`aria-current="true"`, "Now reading") at 1440px and 390px.
2. `packages/ui/src/components/LayerExplorer/LayerExplorer.test.tsx:66, 148-156` - nit. The tests use 64 / 56,
   which are also the CSS fallbacks in `LayerExplorer.css:27, 78`, so hard-coding the phone offset (or dropping
   the inline style) survives. Use other values in the sticky-top test (for example `{ desktop: 80, phone: 40 }`).
3. `packages/ui/src/components/LayerExplorer/LayerExplorer.test.tsx:176-191` - nit. "Makes layer 1 current" is
   checked from layer 1. Scroll to a later layer first (the jump test at `:193-204` already does) and assert the
   new part's first card is current after the click.
4. `packages/ui/src/components/LayerExplorer/LayerExplorer.stories.tsx:7` and `LayerExplorer.tsx:129` - nit.
   "plan section ..." omits the directory; write `specs/014-info-page/plan.md, section "6. Testing"` and
   `section "5. Analytics"` (reviewer instructions item 4).
5. `packages/ui/src/components/LayerPanel/LayerPanel.tsx:260-270` and `LayerPanel.test.tsx:158` - nit. The
   regression test covers object refs only; add a callback-ref case.
6. `specs/014-info-page/T13-layer-explorer/change-log.md:41-42` - nit. The `pnpm --filter @modular-house/ui test`
   check has an empty result. Record the run (reviewer: unit project 17 files, 187 passed, 1 skipped).
