# Change log: T18 Metadata and structured data

## [2026-12-18T21:05:00+00:00] - test(web): address the T18 review nits in the metadata checks

**Outcome sought:** as the first entry; this entry answers the PASS-WITH-NITS review (`review-log.md`, top entry,
2026-12-18).
**Sources:** `specs/014-info-page/T18-how-we-build-metadata/review-log.md`, findings 1 to 3.

### Red
- Test-strengthening and comment change; the stronger assertions pass on the existing metadata.

### Green
- Files changed: `apps/web/src/test/routes/how-we-build-metadata.test.tsx` (breadcrumb names are 'Home' and the
  route title, finding 1; the Twitter alt equals `HOW_WE_BUILD_HERO.imageAlt`, finding 2);
  `apps/web/scripts/export-hero-image.ts` (names `specs/014-info-page/implementation-script.md`, section "Worklist",
  finding 3); this change log (references in the first entry name directory and section, finding 3)
- Passing run: `npx vitest run src/test/routes/how-we-build-metadata.test.tsx` (in `apps/web`) -> `Tests  10 passed
  (10)`

### Checks
- `pnpm --filter @modular-house/web typecheck` and `lint` -> exit 0

### Deviations
- none

### Open for the owner
- none beyond the first entry

## [2026-12-18T20:37:22+00:00] - feat(web): add the how we build metadata, faq schema and sharing image

**Outcome sought:** a `routesMetadata` entry with title, description, canonical, Open Graph image, Twitter card,
sitemap priority 0.7, and `WebPage`, `BreadcrumbList` and `FAQPage` schema. The `FAQPage` items are generated from
`BUILDER_CHECKLIST` (question and our answer).
**Sources:** `specs/014-info-page/plan.md`, section "4. Page and Routing" (third and fourth bullets);
`specs/014-info-page/implementation-script.md`, section "Decisions already made", item 2 (files read by the build
scripts stay free of the UI package), and section "Worklist", task T18; patterns
`apps/web/src/data/house-extension-faqs.ts`, `apps/web/src/test/routes/house-extension-faqs.test.tsx` and
`apps/web/src/test/routes/about-sharing-image.test.ts`; `apps/web/scripts/sitemap-generator.ts`
(`generateSitemapXml`).

### Red
- Test: `apps/web/src/test/routes/how-we-build-metadata.test.tsx` - 10 tests (entry listed and mapped; title,
  description, canonical; Open Graph and Twitter image; sitemap priority; WebPage, BreadcrumbList and FAQPage present;
  FAQPage equals the checklist question and answer, in order; two-item breadcrumb; sitemap entry with priority 0.7;
  sharing image file 1200x630 JPEG as declared; `App` renders the page at `/how-we-build`, not the catch-all)
- Failure seen: `Error: routesMetadata has no entry for /how-we-build`, `Tests  10 failed (10)`

### Green
- Files changed:
  - `apps/web/src/routes-metadata.ts` (the `/how-we-build` entry after `/about`, keeping the file in priority order;
    imports `BUILDER_CHECKLIST`, which is UI-free and already in `tsconfig.node.json` since T03)
  - `apps/web/scripts/export-hero-image.ts` (also writes the 1200x630 sharing JPEG, covered from the full uncropped
    photograph, centred; `SHARING_IMAGE` config; log paths relative to the parent folder)
  - `apps/web/public/resource/how-we-build/how-we-build-share.jpg` (new, 66.2KB; the five hero files were rewritten
    by the same run and are byte-identical, so git shows no change)
  - `apps/web/src/test/routes/how-we-build-metadata.test.tsx` (new)
  - `apps/web/src/test/routes/how-we-build.test.tsx` (header comment only: the note that `App` would serve the
    catch-all until T18 is replaced by a pointer to the new test)
  - this change log; the T18 box in `specs/014-info-page/implementation-script.md`
- Source used: `specs/014-info-page/design/hero/info_page_hero.jpeg`
- Passing run: `npx vitest run src/test/routes/how-we-build-metadata.test.tsx src/test/routes/route-coverage.test.tsx
  src/test/routes/how-we-build.test.tsx` (in `apps/web`) -> `Tests  25 passed (25)`

### Checks
- `pnpm --filter @modular-house/web typecheck` (both tsconfigs, node config included) -> exit 0
- `pnpm --filter @modular-house/web lint` -> exit 0
- `pnpm --filter @modular-house/web test:run` -> `Test Files  75 passed (75)`, `Tests  654 passed (654)`

### Deviations
- The title, description and sharing text are not in the design export (`specs/014-info-page/design/README.md` covers
  page copy only). They are built from the page's own wording: title "How We Build — What’s Inside Every Modular
  House"; description "What’s inside every Modular House, layer by layer: the foundation, walls and roof of our
  engineered steel structure, and the questions to ask any builder before you buy."; Twitter alt text is the hero alt
  "Steel frame going up on site", written as a literal because `how-we-build-data.ts` imports UI package types and
  cannot be read from `routes-metadata.ts` (`specs/014-info-page/implementation-script.md`, section "Decisions
  already made", item 2).
- No `Product` schema: the page sells nothing directly and prices stay in the garden room schema (`specs/014-info-page/plan.md`,
  section "4. Page and Routing", lists only `WebPage`, `BreadcrumbList` and `FAQPage`).
- Sitemap `changefreq: 'monthly'`, as `/about`, the other 0.7 page.

### Open for the owner
- Confirm the search title and description above (not supplied in the design copy).
- The FAQPage repeats the draft checklist answers (`specs/014-info-page/plan.md`, section "8. Open Before
  Launch", first bullet); confirm them
  before launch, since they are published to search engines.
