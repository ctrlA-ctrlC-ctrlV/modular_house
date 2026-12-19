# Review log: T18 Metadata and structured data

## 2026-12-18 - T18 (baseline: 4892ea2, reviewed: d893e8d)

T18 - PASS-WITH-NITS - the metadata entry, FAQPage-from-checklist, sitemap entry and 1200x630 sharing JPEG are in
place and tested; each test fails when its part is reverted; three nits on test strength and document references.

**Done when, line by line:**
- [x] Outcome: `routesMetadata` entry - `apps/web/src/routes-metadata.ts:684-743`, placed after `/about`. Title,
  description, canonical `https://modularhouse.ie/how-we-build`, Open Graph (image, 1200x630, `image/jpeg`, url),
  Twitter `summary_large_image` with the same image and alt text, sitemap `priority: 0.7`, `changefreq: 'monthly'`.
  Title and Open Graph title follow the `/about` convention (Open Graph title adds `| Modular House`).
- [x] Outcome: `WebPage`, `BreadcrumbList` and `FAQPage` schema - FAQPage built by
  `BUILDER_CHECKLIST.map(...)` with `name: row.question` and `text: row.ourAnswer` (`:718-728`); WebPage and
  BreadcrumbList from `generatePageSchema` (`:730-737`). No `Product` schema, as the task note says.
- [x] Test first: schema question and answer equal the checklist exactly - `how-we-build-metadata.test.tsx:128-140`
  compares each item, in order, with `BUILDER_CHECKLIST[index].question` / `.ourAnswer`, plus a length check.
  Mutation `text: row.ourAnswer` -> `text: row.whyItMatters`: 1 failed (this test).
- [x] Test first: the route is in the sitemap set - `:157-163` runs `generateSitemapXml` and requires a `<url>` for
  the canonical with `<priority>0.7</priority>`. Mutation priority 0.7 -> 0.5: 2 failed (metadata and sitemap tests).
- [x] Test first: T01's guard passes with the new path - `route-coverage.test.tsx` 4 passed. Mutation path
  `/how-we-build` -> `/how-we-build-x`: 12 failed, including both route-coverage guard tests and the `App` render test.
- [x] Sharing image - `apps/web/public/resource/how-we-build/how-we-build-share.jpg`: `file` reports
  `JPEG image data, progressive, 1200x630`, 67,743 bytes; matches `imageWidth`/`imageHeight`/`imageType`. Viewed: the
  full frame and both workers are in shot, no text overlay. Mutation renaming the file in the metadata: 1 failed
  (`serves a sharing image with the declared size and type`).
- [x] `routes-metadata.ts` stays free of the UI package - its imports (`:25-31`) are all local; the new one,
  `./data/how-we-build-checklist`, imports only `type BuilderChecklistRow` from `../types/how-we-build` and is listed
  in `apps/web/tsconfig.node.json:41`. The Twitter alt is a literal for this reason and equals
  `HOW_WE_BUILD_HERO.imageAlt` (`apps/web/src/data/how-we-build-data.ts:500`) today.
- [x] Done when: tests pass and `pnpm --filter @modular-house/web typecheck` passes (node config included) - see
  re-run below; the script runs `tsc --noEmit && tsc --noEmit -p tsconfig.node.json`.

**Re-run by the reviewer:**
- `npx vitest run src/test/routes/how-we-build-metadata.test.tsx src/test/routes/route-coverage.test.tsx
  src/test/routes/how-we-build.test.tsx src/test/routes/seo.test.tsx` (in `apps/web`) -> `Test Files 4 passed (4)`,
  `Tests 27 passed (27)`
- `pnpm --filter @modular-house/web typecheck` -> exit 0 (both tsconfigs)
- `pnpm --filter @modular-house/web lint` -> exit 0
- Mutations above, each restored with `git checkout -- apps/web/src/routes-metadata.ts`; `git status --short` clean
  before writing this entry.

**Typing audit:** `git diff 4892ea2 d893e8d | grep -nE "\bany\b|as unknown as|@ts-(ignore|expect-error)"` -> hits are
the English word "any" in comments and copy only. A search for added ` as <Type>` casts and non-null `!` -> none; the
new test avoids the `as SchemaQuestion[]` cast used by the `house-extension-faqs.test.tsx` pattern and narrows with
type guards instead. `any` found: none. `unknown` uses: `isRecord` / `isSchemaQuestion` parameters and the
`getSchema` return type in `how-we-build-metadata.test.tsx:55-81`; they narrow `SchemaDef.data`, which the existing
type declares as `Record<string, unknown>` (`apps/web/src/types/seo.ts:59`), so `unknown` is imposed by that
pre-existing type and is narrowed before use. Accepted.

**Diff audit:** `git diff --name-only 4892ea2 d893e8d` lists 7 files (`how-we-build-share.jpg`,
`export-hero-image.ts`, `routes-metadata.ts`, `how-we-build-metadata.test.tsx`, `how-we-build.test.tsx`, the change
log, `implementation-script.md`); each is named in the change log: yes. Dependency or lockfile changes: none (`sharp`
was already a dev dependency used by the export scripts and `about-sharing-image.test.ts`).

**Deviations reviewed:** title and description written from the page copy (none supplied in the design export) and
raised under "Open for the owner" - reasonable. No `Product` schema - matches plan section "4. Page and Routing".
`changefreq: 'monthly'` as `/about`, the other 0.7 page - reasonable. Literal Twitter alt because the data file
imports UI types - correct under "Decisions already made", item 2, but see finding 2.

**Findings:**
1. `apps/web/src/test/routes/how-we-build-metadata.test.tsx:142-146` - nit. The test is named "names the page in the
   breadcrumb under Home" but only checks that there are two items. Fix asked: assert `items[0].name === 'Home'` and
   `items[1].name` equals the route's `seo.title` (narrowing with `isRecord`, no casts).
2. `apps/web/src/routes-metadata.ts:714` - nit. The Twitter alt is a copy of `HOW_WE_BUILD_HERO.imageAlt` with no
   guard against drift. Fix asked: in the metadata test (which may import the UI-typed data file), assert
   `seo.twitter.imageAlt` equals `HOW_WE_BUILD_HERO.imageAlt`, replacing the `toBeTruthy` at `:111`.
3. Document references - nit (Reviewer instructions, item 4). `specs/014-info-page/T18-how-we-build-metadata/
   change-log.md:49` cites `implementation-script.md` without its directory; `:50` and `:56` cite "plan section ..."
   without naming `specs/014-info-page/plan.md`; `apps/web/scripts/export-hero-image.ts:27` cites "task T18" without
   the document. Fix asked: write each as `specs/014-info-page/<document>`, section "<name>".
