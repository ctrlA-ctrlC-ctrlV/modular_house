# Review log: T04 Page data and data-integrity tests

## 2026-12-18 - T04 (baseline: 04cf639, reviewed: bbc84c6)

T04 - PASS-WITH-NITS - all 27 layers, the part copy, hero, stats and intro match the canvas word for word (checked field by field by the reviewer, not only the three spot checks), markers, chips and drawing sizes are correct, and typecheck, lint and tests pass; nits only on partial document references, a downstream `ReadonlyArray` / `StatItem[]` mismatch and the untested drawing sizes.

**Done when, line by line:**
- [x] `HOW_WE_BUILD_PARTS: ReadonlyArray<BuildPart>` exported with Foundation 8 layers (markers 1 to 8),
  Wall 12 layers in 9 positions (1A/1B, 2A/2B, 9A/9B), Roof 7 layers (markers 1 to 7) -
  `apps/web/src/data/how-we-build-data.ts:134-461`.
- [x] Option groups and chips as in `specs/014-info-page/design/README.md`, section "Order and markers":
  `wall-outer-finish` "choose 1A or 1B" (lines 233, 244), `wall-finish-backing` "goes with 1A" / "goes
  with 1B" (lines 255, 266), `wall-inner-finish` "choose 9A or 9B" (lines 337, 348).
- [x] `HOW_WE_BUILD_HERO`, `HOW_WE_BUILD_STATS` (typed `ReadonlyArray<StatItem>` from `@modular-house/ui`)
  and `HOW_WE_BUILD_INTRO` - lines 468-492. Byte comparison by the reviewer: every hero, intro and stat
  string occurs verbatim in `specs/014-info-page/design/canvas/PicPageD.dc.html` (lines 40, 46-48, 152 of
  the tag-split file), including U+2019 in "What’s" (three places) and U+2014 in the intro text; no
  straight `What's` in the data file.
- [x] Text copied word for word - reviewer script (scratchpad, not committed) evaluated
  `specs/014-info-page/design/canvas/content.js`, rebuilt the expected 27 layers from `floor`,
  `outside.clad` / `outside.render`, `core`, `inside.plaster` / `inside.panel` and `roof` in the README
  order, and compared `id`, `marker`, `name`, `mm`/`thicknessMm`, `tag` (only when no `mm`), `what`,
  `why`, `watch`, `src` and `alt` for every layer: 0 mismatches. No canvas layer has both `mm` and `tag`
  (14 `mm` + 13 `tag` = 27).
- [x] Part summaries equal `tabs.<key>.sum`; the wall uses the 212mm sentence, which equals
  `tabs.walls.sum` - lines 442, 450, 458.
- [x] Illustration paths `/resource/how-we-build/<part id>/<layer id>[-ab].<webp | svg>` with `-ab` for
  all six A/B layers; every referenced file exists under `specs/014-info-page/design/drawings/`.
- [x] Alt text "<name> highlighted in the <foundation | wall | roof> build-up" - line 125; equals the
  canvas `parts.<key>.noun.toLowerCase()` for all three parts.
- [x] Drawing sizes: reviewer read the `viewBox` of each SVG actually referenced (including the `-ab`
  files) and the VP8X header of each foundation WebP: all 27 `width`/`height` values match (1920x1080;
  roof 546x546; wall 539x598 cladding and core, 529x592 render and mesh, 541x599 panel; `walls-pb-ab.svg`
  is 539x598).
- [x] Test `apps/web/src/data/__tests__/how-we-build-data.test.ts` covers every "Tests first" item:
  counts 8/12/7 (line 254), positions 8/9/7 and progress segments via `getProgressSegments` (258),
  part ids in order (250), exact marker order (266), unique markers (274), shared numeric marker per
  group (291), exactly one of `thicknessMm`/`tag` (307), ids unique and equal to `highlight` keys (315),
  four stats (406), three-layer spot check read with `fs` (380-402).
- [x] No price literal: `grep -nE "€|[0-9]{3},[0-9]{3}|price|Cents"` finds only the word "price" in two
  `questionToAsk` strings and the header note that prices come from the catalogue.

**Re-run by the reviewer:**
- `npx vitest run src/data/__tests__/how-we-build-data.test.ts` (in `apps/web`) -> `Tests 21 passed (21)`.
- Data file moved aside -> `Failed to resolve import "../how-we-build-data"`, `Test Files 1 failed`;
  restored.
- Mutations, each restored with `git checkout`:
  wall markers 3 and 4 swapped -> "keeps the canvas reading order and markers exactly" fails;
  one character in `walls-frame` `whyItMatters` -> "copies walls-frame word for word" fails;
  `walls-mesh` `optionGroup` removed -> two option-group cases fail;
  hero `’` replaced by `'` -> "uses the README hero copy" fails;
  `floor-dpm` tag changed -> "copies floor-dpm word for word" fails;
  `walls-wp` given the cladding drawing size -> all 21 pass (see finding 3).
- `pnpm --filter @modular-house/web typecheck` -> exit 0 (both tsconfigs).
- `pnpm --filter @modular-house/web lint` -> exit 0.
- `pnpm --filter @modular-house/web test:run` -> `Test Files 71 passed (71)`, `Tests 609 passed (609)`,
  exit 0.

**Typing audit:** `any` found: none (the grep hits are the English word "any" in a comment and in layer
copy). `as` casts: none. Non-null `!`: none. `@ts-ignore` / `@ts-expect-error`: none. `unknown` uses:
`how-we-build-data.test.ts:87-127,140` only, all for the result of `JSON.parse` on text read from
`content.js` with `fs` (external to the program), narrowed by `isCanvasContent` before use. The data file
has no `unknown`. Constants are `ReadonlyArray<T>` in `SCREAMING_SNAKE_CASE`; the internal
`DrawingSize` interface documents every member.

**Diff audit:** `git diff --name-only 04cf639 bbc84c6` lists 4 files (`how-we-build-data.test.ts`,
`how-we-build-data.ts`, the T04 `change-log.md`, `implementation-script.md`); each is named in the change
log: yes. Dependency or lockfile changes: none.

**Deviations recorded in the change log:** all three accepted. Option group ids follow the plan's
`wall-outer-finish` example. Setting `width`/`height` now is correct (verified above) and leaves T06 only
`srcSet` and file checks. Using the part id as the alt-text word equals the canvas rule for all parts.
The `> note:` under the ticked T04 box is present (`implementation-script.md:330-331`).

**Findings:**
1. `apps/web/src/data/how-we-build-data.ts:32`, `apps/web/src/data/__tests__/how-we-build-data.test.ts:189,228,238` -
   nit - document references that omit the directory or the word "section": `implementation-script.md,
   "Decisions already made", item 8` and `design/README.md, "Order and markers"`. Write
   `specs/014-info-page/implementation-script.md, section "Decisions already made", item 8` and
   `specs/014-info-page/design/README.md, section "Order and markers"` (and likewise for "Display rules
   from the canvas").
2. `apps/web/src/data/how-we-build-data.ts:479` - nit (forward to the page task, worklist line 561) -
   `HOW_WE_BUILD_STATS` is `ReadonlyArray<StatItem>`, as the typing rules require, but
   `StatsBarProps.stats` (`packages/ui/src/components/StatsBar/StatsBar.tsx:86`) is `StatItem[]`, so
   `<StatsBar stats={HOW_WE_BUILD_STATS} />` will not compile. When that task adds the dark tone, widen the
   prop to `ReadonlyArray<StatItem>` (additive, existing callers unaffected) rather than copying or casting.
3. `apps/web/src/data/__tests__/how-we-build-data.test.ts:339-344` - nit - only positive dimensions are
   checked, so a wrong drawing size survives (mutation above). Accepted for T04 because the task defers
   size-against-file checks to T06; T06 must add them. Also for T06/the panel: the three wall `viewBox`
   sizes differ slightly, while `specs/014-info-page/design/README.md`, section "Asset notes for T06 and
   T16", requires the reserved box not to change when the drawing swaps, so the panel must reserve one
   box rather than use each layer's `width`/`height` directly.
