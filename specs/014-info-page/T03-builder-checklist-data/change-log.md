# Change log: T03 Builder checklist data, free of the UI package

## [2026-12-18T14:38:18+00:00] - test(web): address the T03 review nits in the checklist data

**Outcome sought:** as below; this entry answers the PASS-WITH-NITS review (`review-log.md`, 2026-12-18).
**Sources:** `specs/014-info-page/T03-builder-checklist-data/review-log.md`, findings 1 to 5.

### Red
- Not applicable: path resolution, comments and documentation only.

### Green
- Files changed: `apps/web/src/data/__tests__/how-we-build-checklist.test.ts` (path to `content.js` resolved
  from `import.meta.url`, not `process.cwd()`; the redundant `{1}` quantifier replaced by a commented single
  space); `apps/web/src/types/how-we-build.ts` (EXTENSION POINTS in the header);
  `specs/014-info-page/implementation-script.md` (`> note:` under T03); this change log (plan reference
  names its path)
- Passing run: `npx vitest run src/data/__tests__/how-we-build-checklist.test.ts` (in `apps/web`) ->
  `Tests  4 passed (4)`; the same file also passes with the working directory set to `C:\`
  (`vitest run --config <apps/web>/vitest.config.ts --root <apps/web> <file>`)

### Checks
- `pnpm --filter @modular-house/web lint` and `typecheck` -> exit 0

### Deviations
- none

### Open for the owner
- none

## [2026-12-18T14:31:04+00:00] - feat(web): add the how we build checklist data and page copy types

**Outcome sought:** `apps/web/src/types/how-we-build.ts` exports `BuilderChecklistRow` (`id`, `question`,
`ourAnswer`, `whyItMatters`) and the page copy types (`HowWeBuildHeroCopy`, `HowWeBuildIntroCopy`), with no
imports from `@modular-house/ui`. `apps/web/src/data/how-we-build-checklist.ts` exports `BUILDER_CHECKLIST`
(9 rows, copied word for word from the `checklist` array in `specs/014-info-page/design/canvas/content.js`).
Both files are added to `apps/web/tsconfig.node.json` "include", with its header comment updated.
**Sources:** `specs/014-info-page/plan.md`, section "1. Data Model" (last paragraph, `BUILDER_CHECKLIST`) and
section "4. Page and Routing" (`FAQPage` built from the checklist); `specs/014-info-page/implementation-script.md`,
section "Decisions already made", item 2; `specs/014-info-page/design/README.md`, section "Page copy outside
`content.js`" (Hero, Explorer intro: fields of the copy types); `specs/014-info-page/design/canvas/content.js`,
`checklist`.

### Red
- Test: `apps/web/src/data/__tests__/how-we-build-checklist.test.ts` - whole file
- Failure seen: `Error: Failed to resolve import "../how-we-build-checklist" from
  "src/data/__tests__/how-we-build-checklist.test.ts". Does the file exist?`

### Green
- Files changed: `apps/web/src/types/how-we-build.ts` (new: `BuilderChecklistRow`, `HowWeBuildHeroCopy`,
  `HowWeBuildIntroCopy`); `apps/web/src/data/how-we-build-checklist.ts` (new: `BUILDER_CHECKLIST`, 9 rows);
  `apps/web/src/data/__tests__/how-we-build-checklist.test.ts` (new: 9 rows, unique slug ids, no empty or
  placeholder field, and word-for-word equality with `content.js` read through `fs` and narrowed with a type
  guard); `apps/web/tsconfig.node.json` (both files in "include", header updated);
  `specs/014-info-page/implementation-script.md` (T03 box ticked); this change log
- Passing run: `npx vitest run src/data/__tests__/how-we-build-checklist.test.ts` (in `apps/web`) ->
  `Tests  4 passed (4)`

### Checks
- `pnpm --filter @modular-house/web typecheck` -> exit 0 (both tsconfigs);
  `npx tsc --noEmit -p tsconfig.node.json --listFiles` lists both new files
- `pnpm --filter @modular-house/web lint` -> exit 0
- `pnpm --filter @modular-house/web test:run` -> `Test Files 70 passed (70)`, `Tests 588 passed (588)`

### Figures used (draft copy, `specs/014-info-page/plan.md`, section "8. Open Before Launch")
- EN1090 light gauge steel; 60-year structural warranty; 190mm wall insulation including 100mm outside the
  frame; 350mm roof insulation (300mm Rockwool plus 50mm EPS); 100mm EPS under the floor; 18mm roof deck;
  "roughly 30% faster than traditional methods".

### Deviations
- The canvas uses straight apostrophes in this array ("won't"), so the data keeps them; the word-for-word
  test enforces this.
- The page copy types carry the fields listed in the README: hero `kicker`, `title`, `titleAccent`, `lead`,
  `ctaLabel`, `ctaHref`, `imageAlt`; intro `sectionId`, `kicker`, `heading`, `text`. The hero image source is
  left to T16, which chooses the hero component and its image props.

### Open for the owner
- Confirm the checklist figures listed above before launch (the canvas copy is draft).
