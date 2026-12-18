# Change log: T06 Layer drawings exported and checked

## [2026-12-18T15:29:54+00:00] - feat(web): export the how we build layer drawings

**Outcome sought:** the 8 foundation drawings from `specs/014-info-page/design/drawings/foundation/` become AVIF
and WebP at 1x and 2x for the reserved box widths, each under 150KB, in
`apps/web/public/resource/how-we-build/foundation/`, produced with `optimise:images` or an extension of it.
The wall SVGs (12, plus the 6 `-ab` versions) and roof SVGs (7) are copied unchanged to
`.../how-we-build/wall/` and `.../how-we-build/roof/`. `srcSet` is added to the foundation
`LayerIllustration` entries; `width` and `height` of SVG entries come from each SVG's `viewBox`.
**Sources:** `specs/014-info-page/plan.md`, sections "2. Assets" and "3.4 Responsive layout" (400px drawing box,
20px padding); `specs/014-info-page/design/README.md`, sections "Folder contents" and "Asset notes for T06 and
T16"; `specs/014-info-page/implementation-script.md`, section "Decisions already made", item 10;
`specs/014-info-page/canvas` artboard `PicExplorerD.dc.html` (drawing box markup).

### Red
- Test: `apps/web/src/data/__tests__/how-we-build-data.test.ts` - `HOW_WE_BUILD_PARTS illustrations > declares the
  width and height of the drawing file`, `> points every src and srcSet candidate to a file under 150KB in
  apps/web/public`, `> gives raster drawings a 1x and 2x WebP srcSet with AVIF siblings, and SVG drawings none`
- Failure seen: `Error: ENOENT: no such file or directory, open
  '...\apps\web\public\resource\how-we-build\foundation\floor-block.webp'`;
  `AssertionError: floor-block: expected [] to have a length of 2 but got +0`

### Green
- Files changed: `apps/web/scripts/export-layer-drawings.ts` (new: a sibling of `optimise-images.ts`, which is
  unchanged; resizes the foundation WebPs to 640w and 1280w as WebP (quality 80) and AVIF (quality 55), copies
  SVGs unchanged, and fails if any output reaches 150KB); `apps/web/package.json` (`export:drawings` script;
  no dependency change, `sharp` was already a dev dependency); `apps/web/public/resource/how-we-build/` (57
  new files: 32 foundation rasters, 18 wall SVGs, 7 roof SVGs); `apps/web/src/data/how-we-build-data.ts`
  (foundation size 640x360, `srcSet` "<layer>.webp 640w, <layer>@2x.webp 1280w" for raster drawings);
  `apps/web/src/data/__tests__/how-we-build-data.test.ts` (the "positive dimensions" check is replaced by three
  file checks: size read from the WebP header or SVG `viewBox` equals the declared size; every `src` and
  `srcSet` URL exists under 150KB; raster entries have a 1x/2x pair with AVIF siblings, SVG entries no
  `srcSet`); `specs/014-info-page/implementation-script.md` (T06 box ticked); this change log
- Export run: `pnpm --filter @modular-house/web export:drawings` -> `Wrote 57 file(s) to
  public\resource\how-we-build`, all marked OK. Largest outputs: 1x WebP about 24KB, 2x WebP about 73KB,
  2x AVIF about 52KB, SVG 11.6 to 14.8KB.
- Passing run: `npx vitest run src/data/__tests__/how-we-build-data.test.ts` (in `apps/web`) ->
  `Tests  23 passed (23)`

### Source files used
  - `foundation/floor-block.webp`
  - `foundation/floor-conc.webp`
  - `foundation/floor-core.webp`
  - `foundation/floor-dpm.webp`
  - `foundation/floor-earth.webp`
  - `foundation/floor-feps.webp`
  - `foundation/floor-sand.webp`
  - `foundation/floor-screed.webp`
  - `roof/roof-deck.svg`
  - `roof/roof-epdm.svg`
  - `roof/roof-reps.svg`
  - `roof/roof-rframe.svg`
  - `roof/roof-rock.svg`
  - `roof/roof-rosb.svg`
  - `roof/roof-rpb.svg`
  - `wall/walls-batten-ab.svg`
  - `wall/walls-batten.svg`
  - `wall/walls-clad-ab.svg`
  - `wall/walls-clad.svg`
  - `wall/walls-eps.svg`
  - `wall/walls-frame.svg`
  - `wall/walls-mem.svg`
  - `wall/walls-mesh-ab.svg`
  - `wall/walls-mesh.svg`
  - `wall/walls-osb1.svg`
  - `wall/walls-osb2.svg`
  - `wall/walls-pb-ab.svg`
  - `wall/walls-pb.svg`
  - `wall/walls-render-ab.svg`
  - `wall/walls-render.svg`
  - `wall/walls-wool.svg`
  - `wall/walls-wp-ab.svg`
  - `wall/walls-wp.svg`

### Checks
- `pnpm --filter @modular-house/web lint` -> exit 0
- `pnpm --filter @modular-house/web typecheck` -> exit 0 (both tsconfigs; `scripts` is in `tsconfig.node.json`)
- `pnpm --filter @modular-house/web test:run` -> `Test Files 72 passed (72)`, `Tests 619 passed (619)`
- `cmp` of each source SVG against its copy under `apps/web/public/resource/how-we-build/` -> no differences

### Deviations
- An extension script, `export-layer-drawings.ts` (`pnpm --filter @modular-house/web export:drawings`), is used
  instead of changing `optimise-images.ts`: that script converts PNG/JPG already under `public/resource` in
  place, while these sources are WebP and SVG outside `public` and need resizing.
- Box widths: the 1x size is 640x360, the largest a 16:9 drawing reaches in the 400px box with 20px padding
  (360px tall) on desktop and tablet; the 2x size is 1280x720. The phone box (250px) uses the same pair through
  the width descriptors, so no separate phone size is written.
- The foundation `width`/`height` change from the source size (1920x1080, set in T04) to the served 1x size
  (640x360), so the declared size matches the `src` file as the new test requires.
- `LayerIllustration` has one `srcSet` (WebP). The AVIF files sit beside each WebP with the same name; the
  descriptor gives no AVIF `srcSet`. For T12, whose default renderer needs AVIF `<source>` elements: either
  derive the AVIF candidates from the WebP `srcSet`, or add an optional AVIF member to `LayerIllustration`
  (additive).
- Carried forward from the T04 review: the three wall `viewBox` sizes differ slightly (539x598, 529x592,
  541x599), so T12's panel must reserve one box size rather than size the box from each layer.

### Open for the owner
- The wall and roof drawings are drafts (`specs/014-info-page/plan.md`, section "8. Open Before Launch",
  second bullet). Replacements must keep the file names, one numbered marker per layer, and the `viewBox`
  sizes, or the data test will name the layer whose size changed.
- Review the foundation drawings at 640x360 and 1280x720 against the canvas: the baked-in callout text is
  smaller at 1x.
