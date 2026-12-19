# Review log: T06 Layer drawings exported and checked

## 2026-12-18 - T06 (baseline: 06f4833, reviewed: a6df73c)

T06 - PASS-WITH-NITS - drawings exported, byte-identical SVG copies, all outputs under 150KB, and the new file tests fail without the assets; nits are one wrong path in the change log, an untested AVIF size, and a `sizes` follow-up for T12

**Done when, line by line:**
- [x] The tests pass - `npx vitest run src/data/__tests__/how-we-build-data.test.ts` (in `apps/web`) ->
  `Tests 23 passed (23)`.
- [x] The tests fail without the change - with `apps/web/public/resource/how-we-build` renamed away, the
  three new illustration tests fail (`declares the width and height of the drawing file`, `points every src
  and srcSet candidate to a file under 150KB in apps/web/public`, `gives raster drawings a 1x and 2x WebP
  srcSet with AVIF siblings, and SVG drawings none`); folder restored. With the `viewBox` of
  `public/.../roof/roof-deck.svg` changed to `-22 -359 547 546`, the size test fails with
  `roof-deck: expected { width: 546, height: 546 } to deeply equal { width: 547, height: 546 }`; file
  restored with `git checkout`.
- [x] The change log lists each source file used - section "Source files used" names 33 files: 8
  foundation WebPs, 7 roof SVGs and 18 wall SVGs (12 plus 6 `-ab`), which is every file in
  `specs/014-info-page/design/drawings/` (`ls` -> 33 drawings).
- [x] "Open for the owner" records that the wall and roof drawings are drafts, citing
  `specs/014-info-page/plan.md`, section "8. Open Before Launch", second bullet.
- [x] SVGs copied unchanged - `cmp` of all 25 source SVGs against `apps/web/public/resource/how-we-build/
  {wall,roof}/` -> no differences; file names kept.
- [x] Every output under 150KB - `find apps/web/public/resource/how-we-build -type f -size +149k` -> none.
  Largest: `floor-block@2x.webp` 76,262 bytes; SVGs 11.6 to 14.8KB.
- [x] Foundation outputs are 640x360 and 1280x720 in WebP and AVIF - read with `sharp().metadata()`: all
  16 1x files are 640x360, all 16 `@2x` files are 1280x720 (formats `webp` and `heif`/AVIF).
- [x] `srcSet` and dimensions in `apps/web/src/data/how-we-build-data.ts` match the files - foundation
  `640x360` (line 71) with `srcSet` "`<layer>.webp 640w, <layer>@2x.webp 1280w`" (line 142); roof
  `546x546`; wall sizes per finish match the three `viewBox` values; SVG entries carry no `srcSet`.
- [x] Chosen widths against `specs/014-info-page/plan.md`, section "3.4 Responsive layout" - desktop
  picture is 8 columns x 400px; with the 20px padding of the drawing box in
  `specs/014-info-page/design/canvas/PicExplorerD.dc.html` a 16:9 drawing is height-limited to 360px, so
  640px is the true 1x width and 1280px the 2x. Tablet (5 columns) and phone (full width x 250px) boxes
  are smaller, so the same pair serves them at 1.6x to 2x density. The choice is sound; see finding 3
  for how the browser picks between them.

**Re-run by the reviewer:**
- `npx vitest run src/data/__tests__/how-we-build-data.test.ts` -> 23 passed.
- `pnpm --filter @modular-house/web export:drawings` -> `Wrote 57 file(s) to public\resource\how-we-build`,
  all OK; `git status` afterwards clean, so the export reproduces the committed files byte for byte.
- `pnpm --filter @modular-house/web lint` -> exit 0.
- `pnpm --filter @modular-house/web typecheck` -> exit 0 (both `tsconfig.json` and `tsconfig.node.json`;
  `scripts` is in the latter's `include`).

**Typing audit:** `any` found: none (`git diff 06f4833 a6df73c -- '*.ts' | grep -nE "\bany\b|as unknown
as|@ts-(ignore|expect-error)"` -> no hits). No `as` casts and no non-null `!`. `unknown` uses: one,
`main().catch((err: unknown) => ...)` in `apps/web/scripts/export-layer-drawings.ts:176`, a rejection
from sharp or the file system (external input), only passed to `console.error`.

**Diff audit:** `git diff --name-only 06f4833 a6df73c` lists 62 files: 57 drawings under
`apps/web/public/resource/how-we-build/` (32 foundation, 18 wall, 7 roof, matching the change log's
count), `apps/web/scripts/export-layer-drawings.ts`, `apps/web/package.json`,
`apps/web/src/data/how-we-build-data.ts`, `apps/web/src/data/__tests__/how-we-build-data.test.ts`,
`specs/014-info-page/implementation-script.md` and the change log; each is named in the change log: yes.
Dependency or lockfile changes: none (`apps/web/package.json` gains only the `export:drawings` script;
`sharp` was already a dev dependency; `pnpm-lock.yaml` unchanged). `optimise-images.ts` is untouched, so
the extension is additive (Open-Closed).

**Findings:**
1. `specs/014-info-page/T06-layer-drawings/change-log.md:14` - nit. The Sources line names
   `specs/014-info-page/canvas`, which does not exist; the artboard is
   `specs/014-info-page/design/canvas/PicExplorerD.dc.html`. Correct the path.
2. `apps/web/src/data/__tests__/how-we-build-data.test.ts:441-445` - nit. AVIF siblings are checked for
   existence and size but not for dimensions (only the WebP pair is read, as the header reader is
   WebP-only). A stale or mis-sized AVIF would pass. Acceptable for now since the export writes both from
   one resize; add an AVIF dimension check if the AVIF set ever gets its own descriptor.
3. `apps/web/src/data/how-we-build-data.ts:142` - nit, forward to T12. The `srcSet` uses width
   descriptors, but `LayerIllustration` has no `sizes` member, so an `<img>` rendering it assumes
   `sizes="100vw"` and will fetch the 1280w file on almost every screen. T12 should either add an
   optional `sizes` to `LayerIllustration` (additive) set to the box width per breakpoint, or switch the
   data to density descriptors (`1x`, `2x`), which fit a box of fixed height. The change log already
   flags the AVIF `<source>` question for T12; this belongs beside it.
4. `apps/web/scripts/export-layer-drawings.ts:18-21` - nit. "The drawing box is 400px tall ... at every
   breakpoint" contradicts the next clause and plan section 3.4 (phone 250px). Reword to "desktop and
   tablet".
5. `apps/web/scripts/export-layer-drawings.ts:146` - nit. `main` is the only function without a JSDoc
   line.
