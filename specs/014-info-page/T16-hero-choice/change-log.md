# Change log: T16 Hero choice and hero image

## [2026-12-18T20:30:00+00:00] - docs(ui): address the T16 review nits in the hero image comments

**Outcome sought:** as the first entry; this entry answers the PASS-WITH-NITS review (`review-log.md`, top entry,
2026-12-18).
**Sources:** `specs/014-info-page/T16-hero-choice/review-log.md`, findings 1 to 4 (finding 5 asks for no change).

### Red
- Comment and formatting change only; no test applies.

### Green
- Files changed: `packages/ui/src/components/HeroWithSideText/HeroWithSideText.tsx` (the WebP and AVIF prop docs say a
  `srcset` with width descriptors is accepted; the render comment no longer claims a single candidate; finding 1);
  `HeroWithSideText.stories.tsx` (blank line before `WithoutExploreLink`; finding 2);
  `apps/web/src/test/utils/image-files.ts` (names section "Worklist"; finding 3);
  `apps/web/src/types/how-we-build.ts` (names section "Decision: `HeroWithSideText`"; finding 4); this change log
- Passing run: `npx vitest run --project unit src/components/HeroWithSideText` (in `packages/ui`) ->
  `Tests  5 passed (5)`

### Checks
- `pnpm --filter @modular-house/ui lint`, `pnpm --filter @modular-house/web lint` and `typecheck` -> exit 0

### Deviations
- none

### Open for the owner
- none beyond the first entry

## [2026-12-18T20:03:08+00:00] - feat(web): pick the side text hero and export the how we build hero image

**Outcome sought:** (a) a recorded decision between `HeroBoldBottomText` (has `titleLine2` in the accent colour, no
kicker) and `HeroWithSideText` (has `subtitle` and a `ReactNode` `title`) for kicker "How we build", title "What’s
inside every Modular House," with accent "layer by layer", the lead sentence, CTA "See What’s Inside" to `#explore`,
overlay, 620px. If neither fits, add one optional prop with a default that leaves current output unchanged. (b)
`specs/014-info-page/design/hero/info_page_hero.jpeg` (2972x1280) cropped to 2:1 from the left edge (2560x1280,
keeping the frame and workers on the right half) and exported as AVIF, WebP and JPEG fallback under 300KB each to
`apps/web/public/resource/how-we-build/hero/`, with a smaller width for phones.
**Sources:** `specs/014-info-page/plan.md`, section "3.1 Reused", Hero row, and section "2. Assets", hero bullet;
`specs/014-info-page/design/README.md`, sections "Page copy outside `content.js`" (Hero) and "Asset notes for T06
and T16"; `specs/014-info-page/design/canvas/PicPageD.dc.html` (`ModularHouse.Hero` import: `variant="overlay"`,
`height="620"`, `kicker`, `title`, `accent`, `cta`, `lead`, `alt`);
`specs/014-info-page/fixing_old_bugs/codebase-questions.md`, "Q14. Which components could an info page reuse?";
`specs/014-info-page/implementation-script.md`, section "Worklist", task T16, and section "Rules" (reused components
change only by an optional prop with a regression test).

### Decision: `HeroWithSideText`

| Need (README, Hero) | `HeroWithSideText` | `HeroBoldBottomText` |
| --- | --- | --- |
| Kicker "How we build" | `subtitle` | none |
| Title with accent "layer by layer" | `title: ReactNode` with `<span className="text-highlight">` | `titleLine1` + `titleLine2` |
| Lead sentence | `description` | none |
| CTA "See What’s Inside" to `#explore` | `button1Text` / `button1Link` | `ctaText` / `ctaLink` |
| Overlay over a photograph | `.hero-overlay` (40% black) | `__overlay` (40% black) |
| Nothing extra on screen | always renders an "Explore" link (bottom right) | always renders `bigText` as a giant `h4` (default "Remodeling") |
| 620px tall | `className` hook (page CSS; Landing already uses `landing-hero`) | no `className` prop |

`HeroWithSideText` covers every field; `HeroBoldBottomText` lacks the kicker and the lead and would need at least two
new props plus a way to drop `bigText`. The only gap in `HeroWithSideText` is its always-present explore link, which
on this page would be a second link to `#explore` next to "See What’s Inside". It gains one optional prop,
`showExploreLink?: boolean` (`@default true`): when `false`, the right-hand footer column is not rendered. Height
(620px) and text placement are page styling through the existing `className` prop, done in T17
(`HowWeBuild.css`), the same pattern as `apps/web/src/styles/landing-hero.css`.

### Red
- Test: `packages/ui/src/components/HeroWithSideText/HeroWithSideText.test.tsx` - `HeroWithSideText explore link >
  omits the explore link and its footer column when showExploreLink is false` (with three companions: identical
  markup without the prop, link present by default, CTA/title/description kept when hidden)
- Failure seen: `AssertionError: expected <a href="#landing_features" …(1)>…(2)</a> to be null`, `Tests  1 failed |
  4 passed (5)`
- Test: `apps/web/src/data/__tests__/how-we-build-hero.test.ts` - `HOW_WE_BUILD_HERO_IMAGE files` (14 tests)
- Failure seen: `× /resource/how-we-build/hero/how-we-build-hero-2560.jpg exists under apps/web/public and is under
  300KB` (and the same for every file: none existed yet)

### Green
- Files changed:
  - `packages/ui/src/components/HeroWithSideText/HeroWithSideText.tsx` (optional `showExploreLink`, default `true`;
    the explore column renders only when it is true)
  - `packages/ui/src/components/HeroWithSideText/HeroWithSideText.test.tsx` (file header widened; four new tests;
    the existing accessibility test is unchanged)
  - `packages/ui/src/components/HeroWithSideText/HeroWithSideText.stories.tsx` (`WithoutExploreLink` story)
  - `apps/web/scripts/export-hero-image.ts` (new: crops the source from the left edge to 2560x1280 and writes AVIF,
    WebP and JPEG at 2560w and AVIF and WebP at 1280w; fails on any file at or over 300KB; sibling of
    `export-layer-drawings.ts`, which is unchanged)
  - `apps/web/package.json` (`export:hero` script; no dependency change, `sharp` was already a dev dependency)
  - `apps/web/public/resource/how-we-build/hero/` (5 new files: `how-we-build-hero-2560.avif` 238.0KB,
    `-2560.webp` 278.1KB, `-2560.jpg` 278.9KB, `-1280.avif` 61.8KB, `-1280.webp` 70.6KB)
  - `apps/web/src/types/how-we-build.ts` (`HowWeBuildHeroImage`)
  - `apps/web/src/data/how-we-build-data.ts` (`HOW_WE_BUILD_HERO_IMAGE`, section 5)
  - `apps/web/src/test/utils/image-files.ts` (new: shared header readers for WebP, AVIF, JPEG and SVG, `srcset`
    parsing with width descriptors, URL-to-file mapping)
  - `apps/web/src/data/__tests__/how-we-build-hero.test.ts` (new)
  - `apps/web/src/data/__tests__/how-we-build-data.test.ts` (its private WebP/AVIF/SVG readers, `toPublicPath` and
    `parseSrcSetUrls` replaced by imports from `image-files.ts`; assertions unchanged)
  - this change log; the T16 box in `specs/014-info-page/implementation-script.md`
- Source used: `specs/014-info-page/design/hero/info_page_hero.jpeg` (2972x1280)
- Passing runs: `npx vitest run --project unit src/components/HeroWithSideText` (in `packages/ui`) ->
  `Tests  5 passed (5)`; `npx vitest run src/data/__tests__/how-we-build-hero.test.ts
  src/data/__tests__/how-we-build-data.test.ts` (in `apps/web`) -> `Tests  37 passed (37)`

### Checks
- `pnpm --filter @modular-house/ui lint` and `typecheck` -> exit 0
- `pnpm --filter @modular-house/web lint` and `typecheck` (both tsconfigs) -> exit 0
- `pnpm --filter @modular-house/ui test` -> `Test Files  64 passed (64)`, `Tests  411 passed | 1 skipped (412)`
- `pnpm --filter @modular-house/web test:run` -> `Test Files  73 passed (73)`, `Tests  633 passed (633)`

### Deviations
- Encoder qualities are low (AVIF 40, WebP 38, JPEG 46): the photograph is fine-grained and at the usual 70 to 80
  the 2560px files are 355 to 452KB. The hero shows it under a 40% black overlay. Measured sizes are listed above.
- No phone JPEG: the JPEG is only the fallback for browsers without AVIF or WebP, so one width is enough.
- `HeroWithSideText` renders the photograph with `alt=""` (decorative; the title carries the meaning), so the README
  alt text "Steel frame going up on site" (`HOW_WE_BUILD_HERO.imageAlt`) is not rendered. Exposing it would need a
  second new prop, which the task allows only one of.
- The test helpers for image headers moved to `apps/web/src/test/utils/image-files.ts` so the hero test and the T06
  drawing test share one copy; this touches the T06 test file without changing what it asserts.

### Open for the owner
- The source is 2972x1280, below the 2880x1440 asked for in plan section "2. Assets". The 2560x1280 desktop file is
  about 1.8x for a 1440px-wide screen, not 2x.
- The left-edge crop drops the right 412px of the photograph: the second worker on the right is cut at the image
  edge. A crop offset further right would keep both workers but move the frame towards the centre, under the hero
  text. Check on the built page (T17) and say if a different offset is wanted.
- The hero alt text is not shown (see Deviations); confirm the photograph may stay decorative.
