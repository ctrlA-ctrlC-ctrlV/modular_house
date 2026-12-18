# Review log: T12 `LayerPanel`

## 2026-12-18 - T12 (baseline: 78b784f, reviewed: 6be86a0)

T12 - PASS-WITH-NITS - every outcome item is built and guarded by a test that fails under mutation; nits on derived-state keying, `sizes`, stories and API surface

**Done when, line by line:**
- [x] Tests pass - `npx vitest run --project unit src/components/LayerPanel/LayerPanel.test.tsx` (in `packages/ui`)
  -> `Tests 16 passed (16)`, three runs in a row, no flake (the file scrolls the window, resizes the viewport
  and emulates media through CDP; `afterEach` resets all three). `npx vitest run --project storybook
  src/components/LayerPanel` -> `Tests 4 passed (4)`.
- [x] Test fails without the change - `LayerPanel.tsx` moved aside: `Failed to import test file ... Failed to
  fetch dynamically imported module`; restored.
- [x] Each "Tests first" item is guarded. Mutations, each restored with `git checkout`, each turned exactly one
  test red (`1 failed | 15 passed`):
  - announce after 0ms instead of 500ms; live region bound to the undebounced text (live-region test);
  - fill only the current segment (1A/1B progress test);
  - drop the AVIF `<source>`; drop `sizes` (picture test);
  - phone figure height 400px instead of 250px (reserved-box test at 390px);
  - keep the previous drawing under reduced motion; never set `layer-panel--reduced-motion` (reduced-motion test);
  - never set `layer-panel--overlaid` (overlaid test);
  - publish panel height without the sticky top (scroll-offset test);
  - cross-fade timer 100s instead of 200ms; leaving drawing without `aria-hidden` (cross-fade test).
- [x] Outcome props `part`, `partIndex`, `partCount`, `currentLayer`, `renderIllustration?` -
  `packages/ui/src/components/LayerPanel/LayerPanel.tsx:90-119`, with JSDoc and `@default` on optional members.
- [x] Default renderer: `<picture>` with AVIF + WebP when `srcSet` is present, plain `<img>` otherwise, always
  `width`/`height` - `LayerPanel.tsx:160-188`. The derived `.avif` files exist beside the WebPs in
  `apps/web/public/resource/how-we-build/foundation/` (T06), and wall/roof stay SVG ("Decisions already made",
  item 10).
- [x] Progress filled from position 1 to the current one ("Decisions already made", item 9) - `LayerPanel.tsx:355`.
- [x] 200ms cross-fade, none under reduced motion; 300ms shadow fade with the `shadow-overlay` token (canvas
  fallback value, as `--shadow-overlay` is not defined in `apps/web/src/styles/style.css`) - `LayerPanel.css`.
- [x] Panel writes its measured edge to `--layer-explorer-scroll-offset` - `LayerPanel.tsx:284-301`.

**Re-run by the reviewer:**
- `pnpm --filter @modular-house/ui lint` -> exit 0
- `pnpm --filter @modular-house/ui typecheck` -> exit 0
- `pnpm --filter @modular-house/ui test` -> `Test Files 58 passed (58)`, `Tests 322 passed | 1 skipped (323)`
  (matches the change log)
- Untracked `src/components/LayerPanel/__screenshots__/` written by the mutation runs was deleted; tree clean.

**Typing audit:** `any` found: none. `unknown` uses: none. `as` casts, `@ts-ignore`/`@ts-expect-error`,
non-null `!`, `eslint-disable`: none (all grep hits are English "as" in comments). `import type {} from
'@vitest/browser-playwright'` in the test is a type-only import for the CDP typing; acceptable.

**Diff audit:** `git diff --name-only 78b784f 6be86a0` lists 8 files; each is named in the change log: yes
(`LayerPanel.{tsx,css,stories.tsx,test.tsx}`, `useCurrentLayer.ts`, `index.ts`, `implementation-script.md`,
`change-log.md`). Dependency or lockfile changes: none.

**Deviations judged:**
- Extra `header` slot: accepted. The canvas (`specs/014-info-page/design/canvas/PicExplorerD.dc.html`) puts the
  tablist inside the sticky panel; T13 needs a place for it. Optional, defaults to nothing.
- Split visible (`aria-hidden`) and announced (visually hidden `aria-live="polite"`) "Now reading": accepted.
  Plan section "3.2 New components" asks for a debounced live region; keeping the visible line in step with the
  drawing is better than delaying it. Browse-mode users still read the announcer copy (at most 500ms stale).
  Absolutely positioned announcer does not take part in the flex gap.
- Offset written on the parent element: accepted, with the contract recorded for T13 (the parent must contain
  the cards). Writing a custom property via `style.setProperty` does not conflict with a React `style` prop
  that omits it.
- AVIF derived from the WebP `srcSet`: accepted; T06 writes both formats with the same stem.
- `sizes` value: correct at 1440px (360px tall at 16:9 = 640px) and on phone; over-states the slot on tablet
  and on narrow desktops (see finding 2). Harmless at DPR 1.
- `useMediaQuery` hydration caveat: accepted. `apps/web/src/main.tsx:40` uses `createRoot`, not `hydrateRoot`,
  so prerendered markup is replaced and no mismatch occurs today; the CSS media query covers motion anyway.
- Layer count = marker positions, shown with `formatPartLabel`: matches the canvas kicker plus the task text;
  correctly left open for the owner.
- `measurePanelEdge` exported: reasonable reuse, but see finding 4.
- T12 box ticked and its `> note:` sits directly under "Done when", in the same two-line form as T07 to T11.

**Other checks:**
- React: setState during render for the cross-fade is the documented derived-state pattern and is
  StrictMode-safe; all timers, observers, listeners and the rAF are cleaned up. `renderToString` is safe
  (`useMediaQuery` guards `window`; observers live in effects).
- Accessibility: leaving drawing and progress bar are `aria-hidden`; on phone the `h2`, kicker, lead and hint
  are `display: none` (T13 shows the part summary as the first list item, plan section "3.4 Responsive
  layout"), while "Now reading" and the live region stay.
- Typography and colour: matches the canvas panel (34/40 title, 17/27 lead, 17/25 "Now reading", 16px hint);
  reading text in the title colour; kicker and "Now reading:" label in the accent as in the canvas
  (`#b55329` on `#f6f5f0` is about 4.7:1, AA). BEM with the `layer-panel` prefix throughout.
- Stories: `globals.viewport` values `tablet` (834px) and `mobile1` (320px) exist in Storybook 10's
  `MINIMAL_VIEWPORTS`, so they work.
- Headers and document references name the document, its directory and section.

**Findings:**
1. `packages/ui/src/components/LayerPanel/LayerPanel.tsx:232` - nit. The cross-fade compares only
   `illustration.src`, and the panel then renders the stored `drawings.current`, not
   `currentLayer.illustration`. Two layers sharing a file but with different `alt` (or a parent changing
   `width`/`height`/`srcSet` for the same `src`) would show stale values. No current data shares a `src`.
   Fix: render `currentLayer.illustration` for the current slot and keep state only for `previous`, or
   compare the whole descriptor.
2. `LayerPanel.tsx:135` - nit. `RASTER_SIZES` says 640px for every width above 640px, but the slot is about
   420px at 834px and about 540px at 1025px. Add a `(max-width: 1024px)` entry (for example
   `calc((100vw - 80px) * 0.6)`) or note the over-fetch as accepted.
3. `LayerPanel.tsx:184` - nit. The `image/webp` `<source>` is emitted even when `srcSet` has no `.webp`
   candidates, mislabelling a JPEG/PNG `srcSet`. Emit it only when `hasWebpCandidates` (fall back to `srcSet`
   on the `<img>` otherwise).
4. `packages/ui/src/index.ts` (`measurePanelEdge` export) - nit. The helper becomes public package API, which
   neither the task nor the deviation list mentions; LayerPanel imports it from the module directly. Drop it
   from `index.ts` or record it as a deviation.
5. `LayerPanel.tsx:284-301` - nit. The effect does not remove `--layer-explorer-scroll-offset` from the parent
   on unmount; a stale offset remains if the panel unmounts while the parent stays. Remove it in the cleanup.
6. `packages/ui/src/components/LayerPanel/LayerPanel.stories.tsx:11,161` - nit. The header says Desktop is a
   "1440px-style layout (default viewport)", but no viewport is set (it uses the canvas frame width), and
   `mobile1` is 320px, not the 390px phone used in the plan. Use `mobile2` (414px) or say 320px, and drop the
   1440px claim or set a desktop viewport.
7. `packages/ui/src/components/LayerPanel/LayerPanel.test.tsx:209` - nit. "Fills segments 1 to 5 for marker 5"
   uses a fixture where 5 is the last position, so it cannot tell "fill all" from "fill to current" on its
   own (the 1A/1B test covers that). A fixture with positions after 5 would make the test stand alone.
