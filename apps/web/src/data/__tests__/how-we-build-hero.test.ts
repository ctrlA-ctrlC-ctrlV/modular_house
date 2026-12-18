/**
 * How We Build -- Hero Image Integrity Tests
 * =============================================================================
 *
 * PURPOSE:
 * Checks the hero photograph files referenced by `HOW_WE_BUILD_HERO_IMAGE`,
 * so a re-export or a hand edit cannot ship a missing, oversized or
 * wrongly shaped hero.
 *
 * RULES CHECKED:
 * - The JPEG fallback and every AVIF and WebP `srcset` candidate exist under
 *   apps/web/public.
 * - Every file is under 300KB.
 * - Every file is exactly 2:1 (width = 2 x height), read from its header.
 * - Each `srcset` width descriptor equals the file's real width, and both
 *   formats offer the same widths: a desktop width and a smaller phone width.
 * - The fallback's declared `width` and `height` match its file.
 *
 * SOURCES:
 * - specs/014-info-page/plan.md, section "2. Assets", hero bullet (2:1,
 *   WebP and AVIF under 300KB).
 * - specs/014-info-page/implementation-script.md, section "Worklist", task
 *   T16 (crop from the left edge to 2560x1280, JPEG fallback, phone width).
 * - specs/014-info-page/design/README.md, section "Asset notes for T06 and
 *   T16".
 *
 * =============================================================================
 */

import { describe, it, expect } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import { parseSrcSet, readImageSize, toPublicPath } from '../../test/utils/image-files';
import { HOW_WE_BUILD_HERO_IMAGE } from '../how-we-build-data';

/** Largest allowed hero file (specs/014-info-page/plan.md, section "2. Assets"). */
const MAX_HERO_BYTES = 300 * 1024;

/** Width of the desktop crop: the full 1280px height of the source at 2:1. */
const DESKTOP_WIDTH = 2560;

/** Every hero file URL: the fallback followed by the AVIF and WebP candidates. */
const ALL_URLS: ReadonlyArray<string> = [
  HOW_WE_BUILD_HERO_IMAGE.src,
  ...parseSrcSet(HOW_WE_BUILD_HERO_IMAGE.srcSetAvif).map((candidate) => candidate.url),
  ...parseSrcSet(HOW_WE_BUILD_HERO_IMAGE.srcSetWebP).map((candidate) => candidate.url),
];

describe('HOW_WE_BUILD_HERO_IMAGE files', () => {
  it('lists a JPEG fallback and AVIF and WebP candidates', () => {
    expect(HOW_WE_BUILD_HERO_IMAGE.src).toMatch(/^\/resource\/how-we-build\/hero\/.+\.jpg$/);
    for (const candidate of parseSrcSet(HOW_WE_BUILD_HERO_IMAGE.srcSetAvif)) {
      expect(candidate.url).toMatch(/^\/resource\/how-we-build\/hero\/.+\.avif$/);
    }
    for (const candidate of parseSrcSet(HOW_WE_BUILD_HERO_IMAGE.srcSetWebP)) {
      expect(candidate.url).toMatch(/^\/resource\/how-we-build\/hero\/.+\.webp$/);
    }
  });

  it.each(ALL_URLS)('%s exists under apps/web/public and is under 300KB', (url) => {
    const filePath = toPublicPath(url);
    expect(existsSync(filePath), url).toBe(true);
    expect(statSync(filePath).size, url).toBeLessThan(MAX_HERO_BYTES);
  });

  it.each(ALL_URLS)('%s is 2:1', (url) => {
    const { width, height } = readImageSize(toPublicPath(url));
    expect(width, url).toBe(height * 2);
  });

  it('declares the fallback width and height of its file, at the desktop width', () => {
    const size = readImageSize(toPublicPath(HOW_WE_BUILD_HERO_IMAGE.src));
    expect(size).toEqual({ width: HOW_WE_BUILD_HERO_IMAGE.width, height: HOW_WE_BUILD_HERO_IMAGE.height });
    expect(HOW_WE_BUILD_HERO_IMAGE.width).toBe(DESKTOP_WIDTH);
  });

  it('gives each srcset candidate a width descriptor equal to its file width', () => {
    for (const srcSet of [HOW_WE_BUILD_HERO_IMAGE.srcSetAvif, HOW_WE_BUILD_HERO_IMAGE.srcSetWebP]) {
      for (const candidate of parseSrcSet(srcSet)) {
        expect(candidate.width, candidate.url).toBe(readImageSize(toPublicPath(candidate.url)).width);
      }
    }
  });

  it('offers the same desktop and smaller phone widths in AVIF and WebP', () => {
    const widthsOf = (srcSet: string): Array<number | null> =>
      parseSrcSet(srcSet).map((candidate) => candidate.width);
    const avifWidths = widthsOf(HOW_WE_BUILD_HERO_IMAGE.srcSetAvif);

    expect(avifWidths).toEqual(widthsOf(HOW_WE_BUILD_HERO_IMAGE.srcSetWebP));
    expect(avifWidths).toHaveLength(2);
    expect(avifWidths[0]).toBe(DESKTOP_WIDTH);
    expect(avifWidths[1]).toBeLessThan(DESKTOP_WIDTH);
  });
});
