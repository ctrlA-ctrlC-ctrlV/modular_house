# Review log: T07 `LayerTabs`

## 2026-12-18 - T07 (baseline: a666b87, reviewed: ed9f300)

T07 - PASS-WITH-NITS - the WAI-ARIA tabs, the roving tab index, the wrapping key model and the 52px/48px heights are
correct and pinned by tests; the Phone story's viewport parameter is ignored by the Storybook 10 UI, `preventDefault`
is untested, and "Foundation" overflows its tab below about 370px.

**Done when, line by line:**
- [x] Tests pass - `npx vitest run --project unit src/components/LayerTabs/LayerTabs.test.tsx` (in `packages/ui`) ->
  `Tests 11 passed (11)`; `npx vitest run --project storybook src/components/LayerTabs` -> `Tests 3 passed (3)`.
- [x] A story shows three tabs with the active state - `LayerTabs.stories.tsx:66` (`WallSelected`, args at lines
  50-55: three tabs, `activeId: 'wall'`); `Interactive` (line 82) holds the selection in state.
- [x] Outcome: `LayerTabsProps` with `tabs`, `activeId`, `onSelect`, `ariaLabel` - `LayerTabs.tsx:59-73`; the tab
  item is the exported `LayerTabItem` (lines 49-56), same shape as the task's inline type.
- [x] `role="tablist"` with `aria-label`; `<button role="tab">` with `aria-selected`, `aria-controls`,
  `tabIndex` 0 only on the selected tab - `LayerTabs.tsx:131-150`.
- [x] Left/Right wrap, Home/End jump, focus moves and selection follows focus - `LayerTabs.tsx:87-100`, `117-126`.
- [x] 52px, 48px at 640px and below - `LayerTabs.css:29`, `60`, `100-104`; measured 52 at 1440px and 48 at 390px by
  the test at `LayerTabs.test.tsx:127-134`.
- [x] Selected tab changes its fill colour - `LayerTabs.css:90-94` (dark fill, light text).
- [x] Exported from `packages/ui/src/index.ts:45` with `LayerTabsProps` and `LayerTabItem`.

**Re-run by the reviewer:**
- Unit project -> `Tests 11 passed (11)`; storybook project -> `Tests 3 passed (3)`.
- Component moved aside -> `Failed to resolve import "./LayerTabs"` / `Failed to import test file` (suite fails).
  Restored.
- Mutations (each restored with `git checkout`):
  - ArrowRight without `% count` -> 1 failed (wrap test). ArrowLeft without the modulo -> 1 failed (wrap test).
  - Focus move removed -> 5 failed (four key cases and the wrap test).
  - Phone `--layer-tabs-height` set to 52px -> 1 failed (height test).
  - Selected `background-color` removed -> 1 failed (fill test).
  - `tabIndex={0}` on every tab -> 1 failed (roving tab index test).
  - `aria-selected` removed -> 1 failed (ARIA test). `Home` case renamed -> 1 failed (Home case).
  - `event.preventDefault()` removed -> **11 passed** (see finding 2).
- Phone story probe (temporary `play` functions, removed): with the committed `parameters.viewport.defaultViewport`
  the Vitest runner renders at `innerWidth` 320 and tab height 48; without a viewport, 1200 and 52; with
  `globals: { viewport: { value: 'mobile1', isRotated: false } }`, 320 and 48.
- Overflow probe (temporary test, removed; tabs inside a 16px-padded container): "Foundation" `clientWidth` /
  `scrollWidth` 112/112 at 390px, 102/106 at 360px, 89/106 at 320px.
- `pnpm --filter @modular-house/ui lint` -> exit 0. `pnpm --filter @modular-house/ui typecheck` -> exit 0.
- Failure screenshots written by the mutation runs were deleted.

**Typing audit:** `any` found: none (the two grep hits are comment text: "any number of tabs" in `LayerTabs.css:12`
and "Header's MobileView" in `LayerTabs.stories.tsx:89`). No `as` casts, no `@ts-ignore`/`@ts-expect-error`, no
non-null `!` (`buttonRefs.current[targetIndex]?.focus()` uses optional chaining). `unknown` uses: none. Props follow
the typing rules: exported `LayerTabsProps`, JSDoc on every member, `@default undefined` on the only optional member
(`className`), `onSelect: (partId: BuildPartId) => void`. The test spy is typed `vi.fn<(partId: BuildPartId) =>
void>()`.

**Diff audit:** `git diff --name-only a666b87 ed9f300` lists 7 files; each is named in the change log: yes
(`LayerTabs.tsx`, `.css`, `.stories.tsx`, `.test.tsx`, `packages/ui/src/index.ts`, `implementation-script.md` box
and note, the change log). Dependency or lockfile changes: none.

**Other checks:** BEM classes `layer-tabs`, `layer-tabs__tab`, `layer-tabs__tab--selected`; no emoji or non-ASCII
characters in the diff; the component, stylesheet and test open with documentation headers, and their document
references name `specs/014-info-page/plan.md` with sections "3.2 New components" and "3.4 Responsive layout". The
change log's deviations are acceptable: `LayerTabItem` is the task's inline type given a name; `className` matches
`StatsBar`; fixed `height` instead of the canvas `min-height: 52px` (`design/canvas/PicExplorerD.dc.html`) is a
defensible reading of "52px tall" but creates finding 3. The claim that the Phone story shows the 48px height holds
only in the Vitest runner (finding 1). Open/Closed: the component is controlled, data-driven and themable through
`--layer-tabs-*` custom properties; adding tabs needs no code change.

**Findings:**
1. `packages/ui/src/components/LayerTabs/LayerTabs.stories.tsx:91-97` - nit. `parameters.viewport.defaultViewport`
   was removed in Storybook 9: `storybook@10.2.14` has no reference to it (its viewport typings expose
   `parameters.viewport.options` and `globals.viewport`), and only `@storybook/addon-vitest`'s
   `dist/vitest-plugin/test-utils.js` still reads it. The Storybook UI therefore opens `Phone` at the default width
   with 52px tabs, so the story does not show the 48px height to a person browsing Storybook. Fix: replace the
   parameter with `globals: { viewport: { value: 'mobile1', isRotated: false } }` (probed: 320px, 48px in the
   runner) and correct the comment at lines 86-90. `Header.stories.tsx:75` has the same problem and is out of scope.
2. `packages/ui/src/components/LayerTabs/LayerTabs.test.tsx:91-101` - nit. No test pins `event.preventDefault()`
   (`LayerTabs.tsx:123`); removing it leaves 11/11 passing, so a regression that lets Home/End and the arrows scroll
   the page would go unnoticed. Fix: in the key cases, assert that `fireEvent.keyDown(...)` returns `false` (the
   event was cancelled), and that it returns `true` for `ArrowDown` in the ignored-key test.
3. `packages/ui/src/components/LayerTabs/LayerTabs.css:58-68`, `100-108` - nit. Fixed `height`, 12px side padding
   and an 18px label make "Foundation" overflow its button below about 370px wide (probe: 102 vs 106px at 360px,
   89 vs 106px at 320px). 360px is a common Android width. A one-word label cannot wrap, so the comment at lines
   55-56 ("when the label wraps") also does not describe a real case. Fix: reduce the phone side padding (for example
   4px) or size the phone label with `clamp()`, and add a 360px case to the height test that checks
   `scrollWidth <= clientWidth`.
4. `packages/ui/src/components/LayerTabs/LayerTabs.tsx:139-149` - nit, for T13. The tabs carry no `id`, so the panel
   cannot follow the APG tabs pattern of `aria-labelledby` pointing at the selected tab; T13 would have to fall back
   to `aria-label`. Also, if `activeId` matches no tab, every tab gets `tabIndex=-1` and the tab list cannot be
   reached with the keyboard (APG: with no selected tab, the first tab takes `tabIndex=0`). Fix: give each tab a
   deterministic id (an optional `tabId` on `LayerTabItem`, or one derived from a prop prefix and the part id), and
   fall back to index 0 for the roving tab index when `activeId` is not found.
5. `packages/ui/src/components/LayerTabs/LayerTabs.css:75-77` - nit, cosmetic. `.layer-tabs__tab:hover` (specificity
   0,2,0) overrides the selected modifier's `border-color` (0,1,0), so hovering the selected tab swaps its dark border
   for the accent. Fix if unintended: scope the hover rule with `:not(.layer-tabs__tab--selected)`.
