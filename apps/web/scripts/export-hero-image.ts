/**
 * export-hero-image.ts
 * =============================================================================
 * Offline export of the How We Build hero photograph.
 *
 * PURPOSE:
 * Crops the supplied hero photograph from the design hand-off folder
 * (specs/014-info-page/design/hero/info_page_hero.jpeg, 2972x1280) to 2:1 and
 * writes the AVIF, WebP and JPEG files the page serves from
 * apps/web/public/resource/how-we-build/hero/, as required by
 * specs/014-info-page/plan.md, section "2. Assets" (hero bullet), and
 * specs/014-info-page/implementation-script.md, section "Worklist", task T16.
 *
 * LAYOUT:
 * - Crop: the full source height (1280px) at 2:1, taken from the left edge
 *   (2560x1280). The steel frame sits centre-right and the workers on the
 *   right, so a left-anchored crop keeps the subject on the right half where
 *   the hero text does not cover it (specs/014-info-page/design/README.md,
 *   section "Asset notes for T06 and T16").
 * - Outputs, named how-we-build-hero-<width>.<format>:
 *     2560x1280  AVIF, WebP, JPEG   desktop and tablet; the JPEG is the
 *                                   fallback for browsers without AVIF/WebP
 *     1280x640   AVIF, WebP         phones (a 620px tall hero at 390px wide
 *                                   shows about 1240 CSS px of a 2:1 image)
 * - Sharing image: 1200x630 JPEG, how-we-build-share.jpg in the parent folder
 *   (apps/web/public/resource/how-we-build/), the Open Graph and Twitter
 *   image of the page (specs/014-info-page/implementation-script.md, section
 *   "Worklist", task T18). It covers 1200x630 from the full,
 *   uncropped photograph, centred, so the frame and both workers stay in
 *   shot; no hero text covers a sharing preview.
 *
 * ARCHITECTURE:
 * A sibling of export-layer-drawings.ts and optimise-images.ts, which are left
 * unchanged. It reads from outside the public folder and crops, which neither
 * of those scripts does. Every output is checked against the 300KB limit; the
 * run fails if any file reaches it. The page data that references these files
 * is HOW_WE_BUILD_HERO_IMAGE in src/data/how-we-build-data.ts, checked by
 * src/data/__tests__/how-we-build-hero.test.ts.
 *
 * EXTENSION POINTS:
 * - A new size is a new entry in HERO_VARIANTS.
 * - A new format is a new entry in a variant's `formats` and in ENCODERS.
 * - Another sharing size is a change to SHARING_IMAGE.
 *
 * Usage:
 *   pnpm --filter @modular-house/web export:hero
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

/** Supplied hero photograph (owner input of 2026-12-18). */
const sourcePath = path.resolve(webRoot, '../../specs/014-info-page/design/hero/info_page_hero.jpeg');

/** Public folder the page reads the hero files from. */
const outputDir = path.join(webRoot, 'public', 'resource', 'how-we-build', 'hero');

/** Folder of the sharing image (the parent of the hero folder). */
const sharingDir = path.dirname(outputDir);

/** Stem shared by every output file name. */
const OUTPUT_STEM = 'how-we-build-hero';

/* -------------------------------------------------------------------------- */
/* Configuration                                                               */
/* -------------------------------------------------------------------------- */

/** Largest allowed output file (specs/014-info-page/plan.md, section "2. Assets"). */
const MAX_OUTPUT_BYTES = 300 * 1024;

/** Width-to-height ratio of every output (specs/014-info-page/plan.md, section "2. Assets"). */
const ASPECT_RATIO = 2;

/** Output formats written by this script. */
type HeroFormat = 'avif' | 'webp' | 'jpg';

/** One output width and the formats written at that width. */
interface HeroVariant {
  /** Output width in pixels; the height is width / ASPECT_RATIO. */
  width: number;
  /** Formats written at this width. */
  formats: ReadonlyArray<HeroFormat>;
}

/** Sizes written for the hero, largest first. */
const HERO_VARIANTS: ReadonlyArray<HeroVariant> = [
  { width: 2560, formats: ['avif', 'webp', 'jpg'] },
  { width: 1280, formats: ['avif', 'webp'] },
];

/** Size and file name of the social sharing image. */
interface SharingImage {
  /** Output file name inside `sharingDir`. */
  fileName: string;
  /** Output width in pixels (Open Graph recommendation: 1200). */
  width: number;
  /** Output height in pixels (Open Graph recommendation: 630). */
  height: number;
}

/** Open Graph and Twitter image of /how-we-build (apps/web/src/routes-metadata.ts). */
const SHARING_IMAGE: SharingImage = { fileName: 'how-we-build-share.jpg', width: 1200, height: 630 };

/** Applies the encoder of one format to a sharp pipeline. */
type Encoder = (pipeline: sharp.Sharp) => sharp.Sharp;

/**
 * Encoder settings per output format. The photograph is fine-grained (gravel,
 * timber, steel mesh), so the qualities are the highest that keep the
 * 2560px files under 300KB with a margin, measured on 2026-12-18:
 * AVIF 40 (238KB), WebP 38 (278KB), JPEG 46 (279KB). The
 * hero shows the photograph under a 40% black overlay, which hides the
 * remaining compression artefacts.
 */
const ENCODERS: Readonly<Record<HeroFormat, Encoder>> = {
  avif: (pipeline) => pipeline.avif({ quality: 40, effort: 6 }),
  webp: (pipeline) => pipeline.webp({ quality: 38, effort: 6 }),
  jpg: (pipeline) => pipeline.jpeg({ quality: 46, mozjpeg: true, progressive: true }),
};

/* -------------------------------------------------------------------------- */
/* Export                                                                      */
/* -------------------------------------------------------------------------- */

/** Result line printed for each written file. */
interface ExportedFile {
  output: string;
  bytes: number;
}

/**
 * Crops the source to the largest left-anchored 2:1 rectangle that uses its
 * full height, writes every variant and format, then the centred sharing image
 * from the uncropped source; prints one line per file and fails on any file
 * over the limit or a source too narrow for the crop.
 */
async function main(): Promise<void> {
  const metadata = await sharp(sourcePath).metadata();
  const sourceWidth = metadata.width ?? 0;
  const sourceHeight = metadata.height ?? 0;
  const cropWidth = sourceHeight * ASPECT_RATIO;
  if (sourceWidth < cropWidth) {
    throw new Error(`Source is ${sourceWidth}x${sourceHeight}; a 2:1 crop needs at least ${cropWidth}px width`);
  }

  fs.mkdirSync(outputDir, { recursive: true });
  const written: ExportedFile[] = [];

  for (const variant of HERO_VARIANTS) {
    // Crop first, then resize, so every output shows the same 2:1 region.
    const resized = sharp(sourcePath)
      .extract({ left: 0, top: 0, width: cropWidth, height: sourceHeight })
      .resize({ width: variant.width, height: variant.width / ASPECT_RATIO });

    for (const format of variant.formats) {
      const output = path.join(outputDir, `${OUTPUT_STEM}-${variant.width}.${format}`);
      await ENCODERS[format](resized.clone()).toFile(output);
      written.push({ output, bytes: fs.statSync(output).size });
    }
  }

  // Sharing image: cover the target box from the full photograph, centred.
  const sharingOutput = path.join(sharingDir, SHARING_IMAGE.fileName);
  await ENCODERS.jpg(
    sharp(sourcePath).resize({ width: SHARING_IMAGE.width, height: SHARING_IMAGE.height, fit: 'cover' }),
  ).toFile(sharingOutput);
  written.push({ output: sharingOutput, bytes: fs.statSync(sharingOutput).size });

  for (const file of written) {
    const flag = file.bytes < MAX_OUTPUT_BYTES ? 'OK  ' : 'OVER';
    console.log(`  ${flag}  ${path.relative(sharingDir, file.output)}  ${(file.bytes / 1024).toFixed(1)} KB`);
  }

  const oversized = written.filter((file) => file.bytes >= MAX_OUTPUT_BYTES);
  console.log(`\nWrote ${written.length} file(s) to ${path.relative(webRoot, sharingDir)}`);
  if (oversized.length > 0) {
    throw new Error(`${oversized.length} file(s) exceed ${MAX_OUTPUT_BYTES / 1024}KB`);
  }
}

main().catch((err: unknown) => {
  console.error('export-hero-image failed:', err);
  process.exit(1);
});
