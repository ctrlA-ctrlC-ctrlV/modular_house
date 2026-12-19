# Change log: T04 Page data and data-integrity tests

## [2026-12-18T14:52:48+00:00] - docs(web): address the T04 review nits in the how we build data

**Outcome sought:** as below; this entry answers the PASS-WITH-NITS review (`review-log.md`, 2026-12-18).
**Sources:** `specs/014-info-page/T04-how-we-build-data/review-log.md`, findings 1 to 3.

### Red
- Not applicable: comment changes only.

### Green
- Files changed: `apps/web/src/data/how-we-build-data.ts` and
  `apps/web/src/data/__tests__/how-we-build-data.test.ts` (document references give the directory and the
  word "section"); this change log
- Passing run: `npx vitest run src/data/__tests__/how-we-build-data.test.ts` (in `apps/web`) ->
  `Tests  21 passed (21)`

### Checks
- `pnpm --filter @modular-house/web lint` and `typecheck` -> exit 0

### Deviations
- Findings 2 and 3 are carried forward, not fixed here: they belong to later tasks.
  - Finding 2 (T17): `StatsBarProps.stats` is `StatItem[]`, so `HOW_WE_BUILD_STATS`
    (`ReadonlyArray<StatItem>`) cannot be passed as is. T17 widens the prop to `ReadonlyArray<StatItem>`
    (additive, existing callers unchanged) with a regression test, rather than copying or casting.
  - Finding 3 (T06, T12): T06 adds the checks that `width`/`height` match each file. The three wall `viewBox`
    sizes differ slightly, so T12's panel reserves one box size rather than each layer's own dimensions.

### Open for the owner
- none

## [2026-12-18T14:44:44+00:00] - feat(web): add the how we build explorer data and section copy

**Outcome sought:** `apps/web/src/data/how-we-build-data.ts` exports `HOW_WE_BUILD_PARTS:
ReadonlyArray<BuildPart>` (Foundation 8 layers, markers 1 to 8; Wall 12 layers in 9 positions, with 1A/1B,
2A/2B and 9A/9B option groups and the README chips; Roof 7 layers, markers 1 to 7), `HOW_WE_BUILD_HERO`,
`HOW_WE_BUILD_STATS` (typed as the UI package's `StatItem`) and `HOW_WE_BUILD_INTRO`, with text copied word for
word, part summaries, illustration paths under `/resource/how-we-build/` and README alt text.
**Sources:** `specs/014-info-page/plan.md`, section "1. Data Model" ("Data rules" and "Other data in the same
file"); `specs/014-info-page/design/README.md`, sections "Mapping `content.js` to the data model", "Display
rules from the canvas", "Page copy outside `content.js`" (Hero, Stats, Explorer intro) and "Asset notes for
T06 and T16" (SVG `viewBox` sizes); `specs/014-info-page/design/canvas/content.js` (layer text, `highlight`
keys); `specs/014-info-page/design/canvas/PicPageD.dc.html` (hero and intro typography: `’` and `—`);
`specs/014-info-page/implementation-script.md`, section "Decisions already made", item 8.

### Red
- Test: `apps/web/src/data/__tests__/how-we-build-data.test.ts` - whole file
- Failure seen: `Error: Failed to resolve import "../how-we-build-data" from
  "src/data/__tests__/how-we-build-data.test.ts". Does the file exist?`

### Green
- Files changed: `apps/web/src/data/how-we-build-data.ts` (new: drawing sizes, `createIllustration`, the 27
  layers, `HOW_WE_BUILD_PARTS`, hero, stats and intro copy);
  `apps/web/src/data/__tests__/how-we-build-data.test.ts` (new: 21 tests: part ids and order, layer counts
  8/12/7, positions and progress segments 8/9/7 through `getProgressSegments`, exact marker order, unique
  markers, option groups and chips, shared numeric marker per group, exactly one of `thicknessMm`/`tag`, ids
  unique and equal to the canvas `highlight` keys, illustration paths with `-ab` variants, alt text, tab
  copy, summaries, a word-for-word spot check of `floor-dpm`, `walls-frame` and `roof-epdm` against
  `content.js` read with `fs`, four stats, hero and intro copy); `specs/014-info-page/implementation-script.md`
  (T04 box ticked); this change log
- The layer entries were generated from `content.js` by a one-off script kept outside the repository (it read
  the JSON literal and printed the TypeScript entries), then wrapped in the documented file by hand, to avoid
  transcription errors.
- Passing run: `npx vitest run src/data/__tests__/how-we-build-data.test.ts` (in `apps/web`) ->
  `Tests  21 passed (21)`

### Checks
- `pnpm --filter @modular-house/web lint` -> exit 0
- `pnpm --filter @modular-house/web typecheck` -> exit 0 (both tsconfigs; the data file is not in
  `tsconfig.node.json`, as it imports `@modular-house/ui`)
- `pnpm --filter @modular-house/web test:run` -> `Test Files 71 passed (71)`, `Tests 609 passed (609)`

### Figures used (draft copy, `specs/014-info-page/plan.md`, section "8. Open Before Launch")
- Stats: 190mm wall insulation, 350mm roof insulation, 100mm floor insulation, 60 yr structural warranty.
- Summaries: 100mm floor insulation; 212mm wall structure and insulation, 190mm of it insulation; 350mm roof
  insulation.
- Thicknesses: floor 150 (thermal blocks), 50 (screed), 100 (EPS), 50 (sand blinding); wall 100 (EPS), 11
  (OSB3), 90 (steel frame), 90 (mineral wool), 11 (OSB3); roof 18 (deck), 50 (EPS), 300 (Rockwool), 11 (OSB),
  12 (plasterboard). Layer copy also names EN1090, OSB3, Clause 804 and the 60-year warranty.

### Deviations
- Option group ids are `wall-outer-finish` (1A/1B), `wall-finish-backing` (2A/2B) and `wall-inner-finish`
  (9A/9B); the README gives only the chips, and the plan names `wall-outer-finish` as an example.
- Illustration `width` and `height` are set now from each drawing (1920x1080 WebP; SVG `viewBox` sizes per
  wall finish and for the roof), so T06 only adds `srcSet` and the file checks. Cladding-variant size is used
  for the shared wall core and for `walls-pb`, matching their files.
- `alt` uses the part id as the part word ("foundation", "wall", "roof"), which equals the canvas
  `noun.toLowerCase()` for all three parts.

### Open for the owner
- Confirm every figure listed above, and the layer copy, before launch (the canvas copy is draft).
