/**
 * Image file readers for data-integrity tests
 * =============================================================================
 *
 * PURPOSE:
 * Shared helpers that let Node-side tests check the static images served from
 * apps/web/public: map a site URL to its file, split a `srcset` string, and
 * read the intrinsic width and height from a file header without decoding the
 * image or adding an image library to the test run.
 *
 * LAYOUT:
 * 1. Paths: the public root and URL-to-file mapping.
 * 2. Header readers: WebP (RIFF), AVIF ('ispe' property), JPEG (SOF marker)
 *    and SVG (root `viewBox`).
 * 3. Dispatch by extension and `srcset` parsing.
 *
 * ARCHITECTURE:
 * Pure functions over `Buffer` and string input, used by
 * src/data/__tests__/how-we-build-data.test.ts (layer drawings, task T06) and
 * src/data/__tests__/how-we-build-hero.test.ts (hero photograph, task T16) of
 * specs/014-info-page/implementation-script.md, section "Worklist". The file sits outside the
 * test include pattern (`*.test.ts`), so it is never collected as a suite.
 *
 * EXTENSION POINTS:
 * A new format is one reader plus one branch in `readImageSize`.
 *
 * =============================================================================
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/* =============================================================================
   SECTION 1: PATHS
   ============================================================================= */

/** Root of the files served by the web app (apps/web/public). */
export const PUBLIC_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../../public');

/** Intrinsic dimensions read from an image file. */
export interface ImageSize {
  width: number;
  height: number;
}

/** Maps a site URL such as '/resource/x.webp' to its file under apps/web/public. */
export function toPublicPath(url: string): string {
  return resolve(PUBLIC_DIR, `.${url}`);
}

/* =============================================================================
   SECTION 2: HEADER READERS
   ============================================================================= */

/**
 * Reads the dimensions of a WebP file from its RIFF header. Supports the
 * lossy ('VP8 '), lossless ('VP8L') and extended ('VP8X') chunk formats.
 */
export function readWebpSize(bytes: Buffer): ImageSize {
  if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error('Not a WebP file');
  }
  const chunk = bytes.toString('ascii', 12, 16);
  if (chunk === 'VP8 ') {
    return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === 'VP8L') {
    const bits = bytes.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8X') {
    return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
  }
  throw new Error(`Unsupported WebP chunk "${chunk}"`);
}

/**
 * Reads the dimensions of an AVIF file from its image spatial extents
 * ('ispe') property: a 4-byte box size, the type 'ispe', 4 bytes of version
 * and flags, then the width and height as big-endian 32-bit integers.
 */
export function readAvifSize(bytes: Buffer): ImageSize {
  const typeOffset = bytes.indexOf('ispe', 0, 'ascii');
  if (typeOffset < 4) {
    throw new Error('AVIF file has no ispe property');
  }
  return { width: bytes.readUInt32BE(typeOffset + 8), height: bytes.readUInt32BE(typeOffset + 12) };
}

/**
 * Reads the dimensions of a JPEG file from its first start-of-frame marker
 * (SOF0 to SOF15, excluding DHT 0xC4, JPG 0xC8 and DAC 0xCC). Each segment
 * after the SOI marker is 0xFF, a marker byte and a big-endian length that
 * includes itself; a SOF segment holds the precision byte, then the height and
 * the width as big-endian 16-bit integers.
 */
export function readJpegSize(bytes: Buffer): ImageSize {
  if (bytes.readUInt16BE(0) !== 0xffd8) {
    throw new Error('Not a JPEG file');
  }
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      throw new Error(`Malformed JPEG segment at byte ${offset}`);
    }
    const marker = bytes[offset + 1];
    const isStartOfFrame =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isStartOfFrame) {
      return { width: bytes.readUInt16BE(offset + 7), height: bytes.readUInt16BE(offset + 5) };
    }
    offset += 2 + bytes.readUInt16BE(offset + 2);
  }
  throw new Error('JPEG file has no start-of-frame marker');
}

/** Reads the width and height of an SVG file from its root `viewBox`. */
export function readSvgSize(text: string): ImageSize {
  const match = /<svg\b[^>]*\bviewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/.exec(text);
  if (!match) {
    throw new Error('SVG has no viewBox on its root element');
  }
  return { width: Number(match[1]), height: Number(match[2]) };
}

/* =============================================================================
   SECTION 3: DISPATCH AND SRCSET PARSING
   ============================================================================= */

/** Reads the intrinsic size of an image file, choosing the reader by extension. */
export function readImageSize(filePath: string): ImageSize {
  if (filePath.endsWith('.svg')) {
    return readSvgSize(readFileSync(filePath, 'utf-8'));
  }
  if (filePath.endsWith('.avif')) {
    return readAvifSize(readFileSync(filePath));
  }
  if (/\.jpe?g$/.test(filePath)) {
    return readJpegSize(readFileSync(filePath));
  }
  return readWebpSize(readFileSync(filePath));
}

/** One candidate of a `srcset` string: its URL and, when present, its width descriptor. */
export interface SrcSetCandidate {
  url: string;
  /** Width in pixels from a 'NNNw' descriptor; null for density or missing descriptors. */
  width: number | null;
}

/** Splits a `srcset` string into its candidates. */
export function parseSrcSet(srcSet: string): SrcSetCandidate[] {
  return srcSet
    .split(',')
    .map((candidate) => candidate.trim().split(/\s+/))
    .filter(([url]) => url !== undefined && url !== '')
    .map(([url, descriptor]) => {
      const widthMatch = descriptor === undefined ? null : /^(\d+)w$/.exec(descriptor);
      return { url, width: widthMatch ? Number(widthMatch[1]) : null };
    });
}

/** Returns the URLs listed in a `srcset` string, without descriptors. */
export function parseSrcSetUrls(srcSet: string): string[] {
  return parseSrcSet(srcSet).map((candidate) => candidate.url);
}
