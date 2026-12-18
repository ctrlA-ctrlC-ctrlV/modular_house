# Change log: T23 Responsive and accessibility pass

## [2026-12-19T01:10:00+00:00] - fix(ui): attach the explorer scroll listener before the page content overflows

**Outcome sought:** close the two nits of `review-log.md` (2026-12-18, T23 follow-up, PASS-WITH-NITS).
**Sources:** `specs/014-info-page/T23-responsive-a11y/review-log.md`, newest entry, findings 1 and 2.

### Red
- Not run red: the case `returns an ancestor styled to scroll whose content fits when overflow is not required`
  (`packages/ui/src/components/LayerExplorer/scroll-container.test.ts`) was written together with the option.
  Without the option the same fixture returns `null`, as the existing case `skips an ancestor whose content
  fits, since it has nothing to scroll` asserts.

### Green
- Files changed:
  - `packages/ui/src/components/LayerExplorer/scroll-container.ts`: `findScrollContainer` takes
    `FindScrollContainerOptions` (`requireOverflow`, default `true`); the header names `auto`, `scroll` and
    `overlay`, and notes that `overflow-x: hidden` alone computes `overflow-y: auto` (finding 2).
  - `packages/ui/src/components/LayerExplorer/useCurrentLayer.ts`: the container scroll listener goes on an
    ancestor that already overflows or, failing that, the nearest one styled to scroll, so a page whose content
    is still loading at mount still gets the listener (finding 1). The jump helpers keep requiring overflow.
  - `packages/ui/src/components/LayerExplorer/scroll-container.test.ts`: the new case above.
- Passing run: `npx vitest run --project unit src/components/LayerExplorer` (in `packages/ui`) -> `Tests 71 passed (71)`

### Checks
- `pnpm --filter @modular-house/ui test` -> `Test Files 67 passed (67)`, `Tests 488 passed | 1 skipped (489)`
- `pnpm lint` -> exit 0; `pnpm typecheck` -> exit 0
- Built site: the only ancestor of the panel styled to scroll is `div.theme-template` (`overflow-y: auto`,
  900/5947), so the listener resolves to the same element as before.

### Deviations
- The container listener itself still has no test that fails without it: the IntersectionObserver reports every
  heading crossing in Chromium, so a jump inside the container is already measured. The listener is a second
  trigger, as the window listener is for window scrolling.

### Open for the owner
- none

## [2026-12-19T00:30:00+00:00] - fix(ui): scroll the page container from the layer explorer and stick its panel to the top

**Outcome sought:** close the two items of the first entry's "Open for the owner": (1) tab changes and layer deep
links must move the element that scrolls the page; (2) no strip above the sticky panel on this page. The owner
decided on 2026-12-18 to fix both as a T23 follow-up, with a sticky offset of 0 on the How We Build page.
**Sources:** first entry below, section "Open for the owner"; `review-log.md` (2026-12-18, PASS-WITH-NITS),
findings 1 to 3; `specs/014-info-page/plan.md`, section "3.2 New components", LayerExplorer (tab change returns to
the panel top; `stickyTopOffset` 64 desktop, 56 phone).

### Red
- `packages/ui/src/components/LayerExplorer/LayerExplorer.test.tsx`, new block "LayerExplorer inside a scroll
  container" (fixture: a fixed, full-viewport `overflow-y: auto` box, as `div.theme-template` on the site):
  - `moves the container, not the window, to the top of the panel when changing tab inside the list` ->
    `AssertionError: expected -400 to be 80`
  - `scrolls a layer deep link into the reading position inside the container` ->
    `AssertionError: expected 0 to be greater than 0`
  - `follows a jump of the container to the end of the list` passed before the change (the IntersectionObserver
    already reports that jump); kept as regression coverage for the new container scroll listener.
- `packages/ui/src/components/LayerExplorer/scroll-container.test.ts` (new) -> `Failed to import test file`
  (module missing).
- `apps/web/src/test/routes/how-we-build.test.tsx`, `sticks the explorer panel to the top of the viewport, since
  the overlay header scrolls away` -> `AssertionError: expected '64px' to be '0px'`

### Green
- Files changed:
  - `packages/ui/src/components/LayerExplorer/scroll-container.ts` (new): `findScrollContainer` (nearest ancestor
    with `overflow-y` auto, scroll or overlay whose content overflows; `null` for the window), `getScrollTop`,
    `scrollContainerBy` (instant scroll of the container or the window).
  - `packages/ui/src/components/LayerExplorer/LayerExplorer.tsx`: the deep-link alignment and the tab-change jump
    call `scrollContainerBy(findScrollContainer(root), delta)` instead of `window.scrollTo`; header documents it.
    Pages that scroll the window still get one `window.scrollTo({ behavior: 'instant' })`, as the existing tests
    require.
  - `packages/ui/src/components/LayerExplorer/useCurrentLayer.ts`: also listens to the scroll container's scroll
    events (element scroll events do not reach `window`); header updated, the old limitation removed.
  - `apps/web/src/routes/HowWeBuild.tsx`: `STICKY_TOP_OFFSET` is `{ desktop: 0, phone: 0 }`, with the reason.
  - `packages/ui/src/test/how-we-build-responsive.test.tsx`: header names #fefefe for the dark `title`
    (review finding 1).
  - Tests named under Red.
- Passing runs: `npx vitest run --project unit src/components/LayerExplorer` (in `packages/ui`) ->
  `Tests 70 passed (70)`; `npx vitest run src/test/routes/how-we-build.test.tsx` (in `apps/web`) ->
  `Tests 20 passed (20)`

### Checks
- `pnpm --filter @modular-house/ui test` -> `Test Files 67 passed (67)`, `Tests 487 passed | 1 skipped (488)`
- `pnpm --filter @modular-house/web test:run` -> `Test Files 77 passed (77)`, `Tests 679 passed (679)`
- `pnpm lint` -> exit 0; `pnpm typecheck` -> exit 0; `pnpm build` -> exit 0
- `pnpm --filter @modular-house/web verify:build` -> `All verified routes passed checks.`;
  `verify:sitemap` -> `Verification SUCCESS. All routes are present in the sitemap.`
- Built site (Playwright, scrolling `div.theme-template`), at 1440x900 and 390x844:
  - reading foundation layer 8 (1440) or 4 (390), then Roof: the container returned to the explorer
    (scrollTop 2681 -> 1181 at 1440, 2737 -> 1237 at 390) and `roof-epdm`, Roof layer 1, was current;
  - `/how-we-build/#walls-frame`: `walls-frame` current on load;
  - panel top 0 while reading; no list text above the panel (screenshot at 390).

### Deviations
- `stickyTopOffset` on this page is 0, not the 64/56 of plan section "3.2 New components": owner decision of
  2026-12-18. The prop and its plan defaults are unchanged; the page passes 0 because its header is an overlay
  that scrolls away.
- Review finding 2 (`font-weight: 400` on `.how-we-build__intro-text` has no failing test): `apps/web` runs in
  jsdom, which does not compute cascaded styles, so the rule is verified by the screenshot review only.
- Review finding 3 (put the scroll issues on the T24 launch list): both are now fixed, so they are not launch
  items.

### Open for the owner
- none beyond the first entry's remaining items (ochre focus ring on dark, canvas mismatches list, T24 manual
  checks)

## [2026-12-18T23:40:00+00:00] - fix(ui): apply the plan's reading text and accessibility rules to the how we build sections

**Outcome sought:** layout matches the table at 1440, 834 and 390 widths; body 18/30 (17/27 phone), labels 16px,
layer names 26px (22px phone); reading text uses the `title` colour token, never `ink-muted`; touch targets at
least 44px; 2px accent focus ring; links underlined.
**Sources:** `specs/014-info-page/plan.md`, section "3.4 Responsive layout" (table and typography paragraph), and
section "6. Testing", "Manual" bullet; `specs/014-info-page/design/canvas/tokens.css` (light and dark `title` and
`ink-muted`); `apps/web/src/styles/style.css` (global `p` rule, `--brand-white`);
`specs/014-info-page/T15-size-quote-picker/review-log.md` (muted copy colour left for this task).

### Red
- **Storybook a11y.** `parameters.a11y.test` set to `'error'` in the six new components' stories (LayerExplorer,
  LayerTabs, LayerPanel, LayerCard, BuilderChecklist, SizeQuotePicker); `npx vitest run --project storybook ...`
  -> `Tests 4 failed | 24 passed (28)`:
  `"ARIA attributes must conform to valid values (aria-valid-attr-value)" Invalid ARIA attribute value:
  aria-controls="story-layer-panel"` (LayerTabs `WallSelected`, `Phone`) and `aria-controls="story-list"`
  (LayerPanel `Phone`, `WithTabs`). The stories rendered tabs without the tab panel they control; the explorer
  stories, which render the real tab panel, passed.
- **Computed styles.** `packages/ui/src/test/how-we-build-responsive.test.tsx` (new, unit project, Chromium):
  - Without the site stylesheet: 5 failures. `expected 28 to be 30` (checklist answers and reasons, desktop and
    tablet); `.size-quote-picker__copy`, `__size-meta` (x4) and `__summary-label`:
    `rgb(184, 188, 196) (expected rgb(255, 255, 255))` at every width.
  - With `apps/web/src/styles/style.css` loaded (as `.storybook/preview.ts` does), the global
    `p:not(...) { color: var(--brand-slate); font-weight: var(--weight-light) }` rule surfaced further
    failures: `.layer-card__meta`, `.layer-panel__lead`, `.layer-panel__now`, `.layer-panel__hint`,
    `.layer-explorer__intro-text`, `.builder-checklist__intro`: `rgb(85, 85, 85) (expected rgb(18, 20, 20))`;
    weight `300` on the lead, "Now reading", phone part summary, checklist intro, quote copy and summary label.
    The same grey was visible on the built page (screenshot review below).

### Green
- Files changed:
  - `packages/ui/src/test/how-we-build-responsive.test.tsx` (new): renders the explorer, checklist and quote
    stories through `composeStories` at 1440x900, 834x1112 and 390x844 and checks tab height, drawing box height,
    panel grid spans, list column widths, stacking on phone, the part summary position, 32px row spacing, the type
    table, reading-text colour and weight, 44px controls, 2px focus rings and underlined links. 56 cases.
  - `packages/ui/src/components/*/*.stories.tsx` (six files): `a11y: { test: 'error' }`. LayerTabs gains a meta
    `render` that adds the controlled tab panel; LayerPanel's `SteppingPanel` adds it when tabs are shown.
  - `packages/ui/src/components/SizeQuotePicker/SizeQuotePicker.css`: copy, size details and summary label use the
    on-panel ink instead of `--brand-on-panel-muted`; the unused `--size-quote-picker-ink-secondary` is removed;
    copy and summary label set weight 400.
  - `packages/ui/src/components/BuilderChecklist/BuilderChecklist.css`: answers and reasons 18/30 (were 18/28);
    intro sets colour and weight 400.
  - `packages/ui/src/components/LayerPanel/LayerPanel.css`: lead, "Now reading" and hint set colour; lead and
    "Now reading" set weight 400.
  - `packages/ui/src/components/LayerCard/LayerCard.css`: measure chip sets colour.
  - `packages/ui/src/components/LayerExplorer/LayerExplorer.css`: phone part summary sets colour and weight 400.
  - `apps/web/src/routes/HowWeBuild.css`: explorer intro paragraph sets weight 400 (it rendered at 300).
- Passing runs:
  - `npx vitest run --project unit src/test/how-we-build-responsive.test.tsx` (in `packages/ui`) ->
    `Tests 56 passed (56)`
  - `npx vitest run --project storybook` on the six components -> `Tests 28 passed (28)`

### Checks
- `pnpm --filter @modular-house/ui test` -> `Test Files 66 passed (66)`, `Tests 476 passed | 1 skipped (477)`
- `pnpm --filter @modular-house/web test:run` -> `Test Files 77 passed (77)`, `Tests 678 passed (678)`
- `pnpm lint` -> exit 0; `pnpm typecheck` -> exit 0; `pnpm build` -> exit 0
- `pnpm --filter @modular-house/web verify:build` -> `All verified routes passed checks.`
- `pnpm --filter @modular-house/web verify:sitemap` -> `Verification SUCCESS. All routes are present in the sitemap.`
- Visual review: the built site (`apps/web/dist/client`, served locally) captured with Playwright at 1440x900,
  834x1112 and 390x844 while scrolling the page's scroll container (`div.theme-template`). Panel and list match
  the plan table at each width; reading text is dark on light sections and white on the quote section after the
  fixes.

### Deviations
- **Test target is the stories, not the canvas.** The canvas files (`specs/014-info-page/design/canvas/*.dc.html`)
  need the design tool's runtime and render as unfilled templates in a browser, so the screenshot review compares
  the built page with the plan table and the canvas source values, not with rendered artboards.
- **Dark `title` is the site's `--brand-white` (#fefefe).** The test expects `rgb(254, 254, 254)` on the quote
  section, the value the site stylesheet gives `--brand-white`; the canvas value is #ffffff.
- **Focus ring on the dark quote section is ochre, not accent.** The test asserts 2px solid rings: accent
  (#b55329) on light sections, ochre (#f1cc53) on the dark section, as built in T15. Accent on `--night` is about
  3.6:1; ochre is far clearer. Recorded for the owner below.
- **Scope of "body" and "labels".** The rules are applied to the explorer list, the checklist intro and answers,
  and the quote copy. Panel summary text (lead 17/27, "Now reading" 17/25) and section kickers (14px uppercase) and
  checklist column headings (15px uppercase) keep their canvas sizes; see below.
- The phone link (`tel:`) is an inline link inside a sentence and is not enlarged to 44px; WCAG 2.5.8 exempts
  inline links. Every button and tab is at least 48px.
- Failure screenshots written by Vitest under `packages/ui/src/test/__screenshots__/` during red runs were deleted
  and are not committed.

### Canvas mismatches for the owner
1. Quote section copy, size details (m², price) and "Your quote request" label: canvas `--on-panel-muted`
   (#b8bcc4, the dark theme's `ink-muted`); now on-panel white, per plan section "3.4 Responsive layout".
2. Checklist answers and reasons: canvas 18/28; now 18/30 (plan body).
3. Reading paragraphs in the explorer, checklist and page intro: canvas regular weight, but the live site rendered
   them at 300 in slate grey (#555555) through the global `p` rule; now title colour, weight 400. This was a live
   defect, not a design choice.
4. Kept as on the canvas, for a decision: panel lead 17/27 and "Now reading" 17/25 on desktop and tablet (the
   summary must fit beside a fixed 400px drawing); section kickers 14px and checklist column headings 15px
   (uppercase eyebrows, not reading labels).

### Open for the owner
- **Tab change on the live site does not return to layer 1.** The site scrolls inside `div.theme-template`
  (`html` and `body` have `overflow: hidden`), but `LayerExplorer` moves the page with `window.scrollTo`
  (`packages/ui/src/components/LayerExplorer/LayerExplorer.tsx:215` deep-link alignment, `:236` tab change). On the
  built page, choosing Roof while reading foundation layer 8 left the scroll position unchanged and showed Roof
  layer 7. The unit tests scroll `window`, so they pass. Fixing it means changing the explorer's scroll target;
  outside this task, not changed.
- **Gap above the sticky panel.** On this page the header is `position: absolute` (overlay) and scrolls away, so
  the sticky offsets of 64px and 56px (task T13, `STICKY_TOP_OFFSET` in `HowWeBuild.tsx`) leave a strip above
  the panel where the list shows through (visible at all three widths). An offset of 0 would close it; the 64/56
  values are fixed by task T13, so this was not changed.
- Confirm the ochre focus ring on the dark section, and the items in "Canvas mismatches for the owner".
- Manual checks remain for T24: VoiceOver and NVDA on the tabs and "Now reading", Lighthouse accessibility, CLS.
