# Change log: T17 `HowWeBuild` route and registration

## [2026-12-18T20:50:00+00:00] - test(web): type the how we build route test without casts

**Outcome sought:** as the first entry; this entry answers the FAIL review (`review-log.md`, top entry, 2026-12-18).
**Sources:** `specs/014-info-page/T17-how-we-build-route/review-log.md`, findings 1 (blocking) and 2 to 4 (nits);
`specs/014-info-page/implementation-script.md`, section "Typing rules" (no `as` casts outside typed test doubles).

### Red
- Finding 1 is a typing-rule breach, not a behaviour change; the failing check is the reviewer's audit grep
  (`as HTMLElement` at `how-we-build.test.tsx:165`, `:175`, `:188`).

### Green
- Files changed: `apps/web/src/test/routes/how-we-build.test.tsx` (`getSection` returns `HTMLElement`, narrowed with
  `instanceof`; the three casts removed; finding 1); `apps/web/src/data/how-we-build-data.ts`
  (`HOW_WE_BUILD_STATS_LABEL`; finding 2); `apps/web/src/routes/HowWeBuild.tsx` (stat strip label from the data file;
  the T16 reference names section "Decision: `HeroWithSideText`"; findings 2 and 3);
  `packages/ui/src/components/StatsBar/StatsBar.css` (comment says the `--brand-*` dark names are optional overrides
  that nothing defines, and the fallbacks are the colours in use; finding 4); this change log
- Passing runs: `npx vitest run src/test/routes/how-we-build.test.tsx src/data/__tests__` (in `apps/web`) ->
  `Tests  83 passed (83)`; `npx vitest run --project unit src/components/StatsBar` (in `packages/ui`) -> `Tests  5
  passed (5)`

### Checks
- `pnpm --filter @modular-house/web typecheck` and `lint`, `pnpm --filter @modular-house/ui lint` -> exit 0
- `git diff 30318c4 -- apps/web/src/test/routes/how-we-build.test.tsx | grep -E " as "` -> no match

### Deviations
- none

### Open for the owner
- none beyond the first entry

## [2026-12-18T20:16:06+00:00] - feat(web): add the how we build page with its quote enquiry

**Outcome sought:** `apps/web/src/routes/HowWeBuild.tsx` composes Header (transparent over the hero), hero,
`StatsBar` (dark tone; if `StatsBarBackground` has no dark value, add `'dark'` as a new union member with its own CSS,
leaving existing values unchanged), explorer intro, `LayerExplorer` with `id="explore"`, `BuilderChecklist`,
`SizeQuotePicker`, footer, in plan order. Data comes only from T03 to T05. `'/how-we-build': HowWeBuild` is added to
`componentMap`. No SEO tags in the component. The page also renders `EnquiryFormModal`; `onQuoteRequest` stores the
picked size and opens the modal with `initialValues={{ roomSize: formatRoomSizeLabel(size) }}`;
`handleEnquirySubmit` follows `GardenRoom.tsx` with `preferredProduct: 'Garden Room'`, `message: "Preferred room
size: <roomSize>"`, `sourcePage: 'how-we-build'`.
**Sources:** `specs/014-info-page/plan.md`, section "Summary" (page order), section "3.1 Reused" (Header, Stat strip
rows) and section "4. Page and Routing" (first two bullets); `specs/014-info-page/implementation-script.md`, section
"Decisions already made", item 7, and section "Worklist", task T17;
`specs/014-info-page/fixing_old_bugs/codebase-questions.md`, "Q13. What does adding a public page involve?";
`specs/014-info-page/design/README.md`, section "Page copy outside `content.js`" (Stats, Explorer intro, Checklist,
Quote); `specs/014-info-page/design/canvas/PicPageD.dc.html`, `PicPageT.dc.html`, `PicPageM1.dc.html` (hero heights
620/600/560, explorer intro spacing and type) and `tokens.css` (dark theme colours); pattern
`apps/web/src/test/routes/cookie-policy.test.tsx` and `house-extension-faqs.test.tsx`.

### Red
- Test: `packages/ui/src/components/StatsBar/StatsBar.test.tsx` (new, the component had no test) - `StatsBar background
  variants > paints the dark variant with a near-black background and light labels`
- Failure seen: `AssertionError: expected 'rgba(0, 0, 0, 0)' to be 'rgb(10, 13, 14)'`, and `tsc`: `error TS2322: Type
  '"dark"' is not assignable to type 'StatsBarBackground | undefined'`
- Test: `apps/web/src/test/routes/how-we-build.test.tsx` - 11 tests (registration and one `h1`, overlay header, plan
  order, hero CTA, dark stat strip, three tabs, checklist rows, catalogue price, no `/contact?product=` link, quote
  opens the form with "The Compact (15m²)", submission payload)
- Failure seen: `Error: componentMap has no entry for /how-we-build`, `Tests  11 failed (11)`

### Green
- Files changed:
  - `packages/ui/src/components/StatsBar/StatsBar.tsx` (`'dark'` added to `StatsBarBackground`; doc comments)
  - `packages/ui/src/components/StatsBar/StatsBar.css` (`--sb-bg-dark`, `--sb-value-color-dark`,
    `--sb-label-color-dark`; `.stats-bar--bg-dark` re-points the value and label aliases; `primary` and `secondary`
    rules untouched)
  - `packages/ui/src/components/StatsBar/StatsBar.test.tsx` (new: default markup equals `'secondary'`, primary and
    dark modifiers, dark computed colours, light variants keep their label colour)
  - `packages/ui/src/components/StatsBar/StatsBar.stories.tsx` (`DarkBackground` story; `dark` in the control)
  - `apps/web/src/types/how-we-build.ts` (`HowWeBuildChecklistCopy`, `HowWeBuildPhone`, `HowWeBuildQuoteCopy`; still no
    import from `@modular-house/ui`)
  - `apps/web/src/data/how-we-build-data.ts` (`HOW_WE_BUILD_CHECKLIST_COPY`, `HOW_WE_BUILD_QUOTE_COPY`, `toPhoneLink`)
  - `apps/web/src/routes/HowWeBuild.tsx` (new: the page)
  - `apps/web/src/routes/HowWeBuild.css` (new: hero height and left-aligned text through the `how-we-build__hero`
    class, explorer intro)
  - `apps/web/src/route-config.tsx` (`'/how-we-build': HowWeBuild`)
  - `apps/web/src/test/routes/how-we-build.test.tsx` (new)
  - this change log; the T17 box in `specs/014-info-page/implementation-script.md`
- Passing runs: `npx vitest run --project unit src/components/StatsBar` (in `packages/ui`) -> `Tests  5 passed (5)`;
  `npx vitest run src/test/routes/how-we-build.test.tsx src/test/routes/route-coverage.test.tsx` (in `apps/web`) ->
  `Tests  15 passed (15)`

### Checks
- `pnpm --filter @modular-house/ui test` -> `Test Files  65 passed (65)`, `Tests  417 passed | 1 skipped (418)`
- `pnpm --filter @modular-house/web test:run` -> `Test Files  74 passed (74)`, `Tests  644 passed (644)`. A first run
  had two failures: `how-we-build-sizes.test.ts > contain no price literal` (fixed, see Deviations) and
  `src/admin/shell/persistence.test.tsx > toggling dark mode PUTs the new themeMode ...`, which passed alone and in
  the second full run (admin code, not touched here; load-dependent).
- `pnpm --filter @modular-house/ui lint` and `typecheck`; `pnpm --filter @modular-house/web lint` and `typecheck` (both
  tsconfigs) -> exit 0

### Deviations
- Rendering in the test: public routes are generated from `routesMetadata`, and this page's entry arrives in T18, so
  `App` would still send `/how-we-build` to the catch-all. The test renders `componentMap['/how-we-build']` at that URL
  inside a router and `HeaderProvider`. Header and footer come from `TemplateLayout`, not the page; the test checks
  that the page sets the overlay header (`{ variant: 'dark', positionOver: true }`).
- `id="explore"`: `LayerExplorer` has no `id` prop, and the canvas puts `id="explore"` on the intro section. The intro
  and the explorer share one `<section id="explore" aria-labelledby=...>`, so the hero CTA lands on the intro, as in
  the canvas, and no reused component changes.
- Section copy for the checklist and the quote was added to the T04 data file as the task asks; their section ids are
  `checklist` (the canvas gives none) and `quote` (canvas).
- The `tel:` link is derived from the displayed number (`toPhoneLink`): written as one 15-digit string it tripped the
  T05 "no price literal" guard (`/\b\d{5,}\b/`). The guard is unchanged. For the same reason the page CSS uses the
  brand tokens without hex fallbacks (`#121414` also matched); the tokens are defined in `apps/web/src/styles/style.css`.
- Dark stat strip colours: the canvas `StatStrip` component is not in the export, so the dark variant uses the canvas
  dark tokens: background `--night` #0a0d0e, captions `--on-panel-muted` #b8bcc4, values the dark accent text #c26536
  (the colour `SizeQuotePicker` uses for its kicker on the same background).
- Prices are formatted with the existing `formatPriceCents` (`apps/web/src/components/ProductConfigurator/utils.ts`),
  which gives "€43,450" as the README summary shows.
- `HowWeBuild.css` exists because the hero needs page-level height (620/600/560px) and left-aligned text, and the
  explorer intro needs its spacing (plan section "4. Page and Routing", first bullet, allows it for page spacing).

### Open for the owner
- Visual check of the page at 1440, 834 and 390 widths once T18 makes the route public (planned during T20's build
  and for T23).
- Figures shown on the page come from the draft copy (plan section "8. Open Before Launch", first bullet): stats
  190mm, 350mm, 100mm, 60 yr; phone +353 83 028 0000; prices from the configurator catalogue.
