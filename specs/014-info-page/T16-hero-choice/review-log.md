# Review log: T16 Hero choice and hero image

## 2026-12-18 - T16 (baseline: 1265c37, reviewed: d32306c)

T16 - PASS-WITH-NITS - the component choice is recorded and correct, the one optional prop leaves existing output
unchanged, the five hero files are 2:1, left-anchored and under 300KB, and every test fails when its change is
reverted; four documentation nits.

**Done when, line by line:**
- [x] The change log names the chosen component and why - `T16-hero-choice/change-log.md`, section "Decision:
  `HeroWithSideText`", with a need-by-need table. Each row checked against the code:
  `HeroBoldBottomText.tsx:57-119` has no kicker, lead or `className` prop (props are `titleLine1`, `titleLine2`,
  `ctaText`, `ctaLink`, three background props, `bigText`, `onCtaClick`, `renderLink`); `bigText` is always rendered
  as an `h4` (`:265-266`, default "Remodeling" at `:147`); its overlay is `--hero-overlay-color` at
  `--hero-overlay-opacity: 0.4` (`HeroBoldBottomText.css:71,77,163-164`). `HeroWithSideText` has `subtitle`,
  `title: ReactNode`, `description`, `button1Text`/`button1Link`, `className`, and a `rgba(0, 0, 0, .4)` overlay
  (`HeroWithSideText.css:120`); before the task its explore column was unconditional. The table is accurate.
- [x] One optional prop with a default that leaves current output unchanged - `HeroWithSideText.tsx:73-80`
  (`showExploreLink?: boolean`, JSDoc and `@default true`), default at `:118`, explore column at `:249-262` (condition at `:250`). The diff
  only wraps the existing `hero-footer-right` markup in `{showExploreLink && (...)}`; the inner markup is byte-for-byte
  the old one, re-indented. `apps/web/src/routes/Landing.tsx:109-127` does not pass the prop, so it gets `true` and
  the old markup. With the column removed, `.hero-footer-area` (`justify-content: space-between`, `:244-250`) keeps
  the description on the left, as the JSDoc says.
- [x] Existing hero tests pass - the original accessibility test is unchanged and passes (re-run below).
- [x] Image tests pass - `how-we-build-hero.test.ts` 14 tests pass; `how-we-build-data.test.ts` (refactored onto
  the shared helpers, assertions unchanged) 23 tests pass.
- [x] Image claims checked independently with `sharp` (scratch script, not committed): source 2972x1280; outputs
  `-2560.avif` 2560x1280 243688 B, `-2560.webp` 2560x1280 284808 B, `-2560.jpg` 2560x1280 285621 B, `-1280.avif`
  1280x640 63310 B, `-1280.webp` 1280x640 72294 B. All are 2:1 and under 307200 B (300KB); the largest has a 7%
  margin. Left-edge crop confirmed: a 128x64 greyscale comparison of the 2560 JPEG against the source cropped at
  `left: 0` gives a mean absolute difference of 0.94, against `left: 412` (right edge) 28.82.
- [x] "Open for the owner" records the 1.8x density (2560 vs 2880), the cut-off second worker and the decorative
  alt text, as the task asks.

**Re-run by the reviewer:**
- `npx vitest run --project unit src/components/HeroWithSideText` (in `packages/ui`) -> `Tests 5 passed (5)`
  (the `fetchPriority` React warning in stderr comes from `OptimizedImage` and predates the task)
- `npx vitest run src/data/__tests__/how-we-build-hero.test.ts src/data/__tests__/how-we-build-data.test.ts` (in
  `apps/web`) -> `Test Files 2 passed (2)`, `Tests 37 passed (37)`
- `pnpm --filter @modular-house/ui lint` -> exit 0; `pnpm --filter @modular-house/web lint` -> exit 0
- `pnpm --filter @modular-house/web typecheck` -> exit 0; `pnpm --filter @modular-house/ui typecheck` -> exit 0
- Mutation checks (each applied to one file, run, restored with `git checkout --` or `mv`; the `__screenshots__/`
  folder the browser runner created was deleted):
  - `{showExploreLink && (` replaced by `{true && (` -> 1 failed ("omits the explore link and its footer column
    when showExploreLink is false")
  - default `showExploreLink = false` -> 2 failed ("renders the same markup for an existing caller that omits
    showExploreLink", "shows the explore link by default")
  - `how-we-build-hero-1280.webp` renamed -> 3 failed (exists and under 300KB, is 2:1, srcset width descriptor)
- `git status --short` after restoring: clean.

**Typing audit:** `any` found: none (the three grep hits are the English word "any" in comments at
`export-hero-image.ts:30,123` and the change log). `unknown` uses: one, `export-hero-image.ts:162`
(`main().catch((err: unknown) => ...)`), an error from outside the program, only logged; allowed by "Typing rules".
No `as` casts, `@ts-ignore`, `@ts-expect-error` or non-null `!`. Data constants are typed (`HERO_VARIANTS:
ReadonlyArray<HeroVariant>`, `ENCODERS: Readonly<Record<HeroFormat, Encoder>>`, `ALL_URLS: ReadonlyArray<string>`).

**Diff audit:** `git diff --name-only 1265c37 d32306c` lists 17 files; each is named in the change log (the five
hero files through the folder and their sizes): yes. Dependency or lockfile changes: none (`apps/web/package.json`
gains only the `export:hero` script; `sharp` was already a dev dependency).

**Findings:**
1. `packages/ui/src/components/HeroWithSideText/HeroWithSideText.tsx:199-203` and `:16`, `:23` - nit. The comment
   says the AVIF/WebP sources are a "single-image srcset" and "No responsive width variants are needed", and the
   prop JSDoc calls them a single "version" of the image. `HowWeBuildHeroImage` (`apps/web/src/types/
   how-we-build.ts:79-81`) maps a two-width `srcset` onto these props, which `OptimizedImage` accepts (`sizes`
   defaults to `100vw`). Fix: state in the prop JSDoc and the comment that a `srcset` string with width descriptors
   is accepted, and drop "No responsive width variants are needed".
2. `packages/ui/src/components/HeroWithSideText/HeroWithSideText.stories.tsx:52-53` - nit. No blank line between the
   closing `};` of `CustomContent` and the JSDoc of `WithoutExploreLink`. Fix: add one blank line.
3. `apps/web/src/test/utils/image-files.ts:19-21` - nit. "task T06" and "task T16" of
   `specs/014-info-page/implementation-script.md` do not name the section. Fix: add section "Worklist".
4. `apps/web/src/types/how-we-build.ts:81` - nit. `specs/014-info-page/T16-hero-choice/change-log.md` is cited
   without a section. Fix: add section "Decision: `HeroWithSideText`".
5. `packages/ui/src/components/HeroWithSideText/HeroWithSideText.test.tsx:74-81` - note, no change asked. The
   regression test compares "prop omitted" with "prop `true`" in the new code, so it pins the default, not the
   pre-task markup. The diff shows the old markup moved unchanged inside the condition, so the claim holds.
