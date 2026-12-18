/**
 * export-layer-drawings.ts
 * =============================================================================
 * Offline export of the How We Build layer explorer drawings.
 *
 * PURPOSE:
 * Copies the layer highlight drawings from the design hand-off folder
 * (specs/014-info-page/design/drawings/) into the web app's public assets
 * (apps/web/public/resource/how-we-build/), producing the formats and sizes
 * required by specs/014-info-page/plan.md, section "2. Assets".
 *
 * LAYOUT:
 * - Raster parts (foundation): every source WebP (1920x1080, callout baked in)
 *   is resized to the reserved drawing box and written as WebP and AVIF at
 *   1x and 2x:
 *     <layer>.webp, <layer>.avif         640x360  (1x)
 *     <layer>@2x.webp, <layer>@2x.avif   1280x720 (2x)
 *   On desktop and tablet the drawing box is 400px tall with 20px padding, so
 *   a 16:9 drawing is shown at most 360px tall and 640px wide
 *   (specs/014-info-page/plan.md, section "3.4 Responsive layout"); the phone
 *   box (250px) is smaller and is served by the same 1x/2x pair.
 * - Vector parts (wall, roof): every SVG is copied unchanged, keeping its file
 *   name (specs/014-info-page/implementation-script.md, section "Decisions
 *   already made", item 10).
 *
 * ARCHITECTURE:
 * A sibling of optimise-images.ts, which converts PNG/JPG files already under
 * public/resource and is left unchanged; this script reads from outside the
 * public folder, resizes, and handles SVG. Both use sharp. Every output is
 * checked against the 150KB limit; the run fails if any file exceeds it.
 *
 * EXTENSION POINTS:
 * - A new part is a new entry in DRAWING_PARTS.
 * - New breakpoint sizes are new entries in RASTER_VARIANTS.
 *
 * Usage:
 *   pnpm --filter @modular-house/web export:drawings
 * =============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

/* -------------------------------------------------------------------------- */
/* Paths                                                                       */
/* -------------------------------------------------------------------------- */

const scriptDir = path.dirname(fileURLToPath(import.meta.url));

/** Root of the apps/web package. */
const webRoot = path.resolve(scriptDir, '..');

/** Design hand-off folder holding one sub-folder of drawings per part. */
const sourceRoot = path.resolve(webRoot, '../../specs/014-info-page/design/drawings');

/** Public folder the page reads the drawings from. */
const outputRoot = path.join(webRoot, 'public', 'resource', 'how-we-build');

/* -------------------------------------------------------------------------- */
/* Configuration                                                               */
/* -------------------------------------------------------------------------- */

/** Largest allowed output file (specs/014-info-page/plan.md, section "2. Assets"). */
const MAX_OUTPUT_BYTES = 150 * 1024;

/** How the drawings of one part are exported. */
interface DrawingPart {
  /** Part id; also the source and output sub-folder name. */
  id: string;
  /** 'raster' drawings are resized and re-encoded; 'vector' drawings are copied. */
  kind: 'raster' | 'vector';
}

/** Parts of the explorer and how their drawings are handled. */
const DRAWING_PARTS: ReadonlyArray<DrawingPart> = [
  { id: 'foundation', kind: 'raster' },
  { id: 'wall', kind: 'vector' },
  { id: 'roof', kind: 'vector' },
];

/** One resized output of a raster drawing. */
interface RasterVariant {
  /** Suffix added to the file stem: '' for 1x, '@2x' for 2x. */
  suffix: string;
  /** Output width in pixels; the height follows the source aspect ratio. */
  width: number;
}

/** Sizes written for every raster drawing. */
const RASTER_VARIANTS: ReadonlyArray<RasterVariant> = [
  { suffix: '', width: 640 },
  { suffix: '@2x', width: 1280 },
];

/** Encoder settings per output format. */
const WEBP_OPTIONS: sharp.WebpOptions = { quality: 80, effort: 6 };
const AVIF_OPTIONS: sharp.AvifOptions = { quality: 55, effort: 6 };

/* -------------------------------------------------------------------------- */
/* Export                                                                      */
/* -------------------------------------------------------------------------- */

/** Result line printed for each written file. */
interface ExportedFile {
  output: string;
  bytes: number;
}

/** Lists the files in a part's source folder that have the given extension. */
function listSources(partId: string, extension: string): string[] {
  const dir = path.join(sourceRoot, partId);
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(extension))
    .sort()
    .map((name) => path.join(dir, name));
}

/** Writes the 1x and 2x WebP and AVIF variants of one raster drawing. */
async function exportRaster(sourcePath: string, outputDir: string): Promise<ExportedFile[]> {
  const stem = path.basename(sourcePath, path.extname(sourcePath));
  const written: ExportedFile[] = [];
  for (const variant of RASTER_VARIANTS) {
    const resized = sharp(sourcePath).resize({ width: variant.width });
    const webpPath = path.join(outputDir, `${stem}${variant.suffix}.webp`);
    const avifPath = path.join(outputDir, `${stem}${variant.suffix}.avif`);
    await resized.clone().webp(WEBP_OPTIONS).toFile(webpPath);
    await resized.clone().avif(AVIF_OPTIONS).toFile(avifPath);
    written.push(
      { output: webpPath, bytes: fs.statSync(webpPath).size },
      { output: avifPath, bytes: fs.statSync(avifPath).size },
    );
  }
  return written;
}

/** Copies one vector drawing unchanged. */
function exportVector(sourcePath: string, outputDir: string): ExportedFile {
  const output = path.join(outputDir, path.basename(sourcePath));
  fs.copyFileSync(sourcePath, output);
  return { output, bytes: fs.statSync(output).size };
}

/** Exports every part's drawings, prints one line per file and fails on any file over the limit. */
async function main(): Promise<void> {
  const written: ExportedFile[] = [];

  for (const part of DRAWING_PARTS) {
    const outputDir = path.join(outputRoot, part.id);
    fs.mkdirSync(outputDir, { recursive: true });

    if (part.kind === 'raster') {
      for (const source of listSources(part.id, '.webp')) {
        written.push(...(await exportRaster(source, outputDir)));
      }
    } else {
      for (const source of listSources(part.id, '.svg')) {
        written.push(exportVector(source, outputDir));
      }
    }
  }

  for (const file of written) {
    const flag = file.bytes < MAX_OUTPUT_BYTES ? 'OK  ' : 'OVER';
    console.log(`  ${flag}  ${path.relative(outputRoot, file.output)}  ${(file.bytes / 1024).toFixed(1)} KB`);
  }

  const oversized = written.filter((file) => file.bytes >= MAX_OUTPUT_BYTES);
  console.log(`\nWrote ${written.length} file(s) to ${path.relative(webRoot, outputRoot)}`);
  if (oversized.length > 0) {
    throw new Error(`${oversized.length} file(s) exceed ${MAX_OUTPUT_BYTES / 1024}KB`);
  }
}

main().catch((err: unknown) => {
  console.error('export-layer-drawings failed:', err);
  process.exit(1);
});
