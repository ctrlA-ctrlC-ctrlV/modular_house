/**
 * How We Build -- Page Data Integrity Tests
 * =============================================================================
 *
 * PURPOSE:
 * Enforces the data rules of the /how-we-build layer explorer and the copy
 * that surrounds it, so that a later edit to the data file cannot silently
 * break numbering, progress, deep links or the word-for-word match with the
 * design copy.
 *
 * RULES CHECKED:
 * - Parts are foundation, wall and roof, in that order.
 * - Layer counts (8, 12, 7) and positions (8, 9, 7) per part; progress
 *   segments equal positions (helper from @modular-house/ui).
 * - Layer order and markers match the canvas reading order exactly.
 * - Markers are unique within a part; A/B option members share the numeric
 *   marker and one option group; plain markers have no option group.
 * - Every layer has exactly one of `thicknessMm` or `tag`.
 * - Layer ids are unique across the page (they are DOM ids) and equal the
 *   canvas `highlight` keys.
 * - Illustration paths, A/B drawing variants and alt text follow the README.
 * - Four stats with the README values; hero, intro and part summaries match
 *   the design copy.
 * - Three layers are spot-checked against content.js, read with `fs`.
 *
 * - Every illustration `src`, every `srcSet` candidate and the AVIF sibling
 *   of every WebP candidate exist under apps/web/public, are under 150KB and
 *   (for `src`) match the declared `width` and `height`: the WebP image
 *   header for raster drawings, the `viewBox` for SVG drawings (task T06).
 *
 * SOURCES:
 * - specs/014-info-page/plan.md, section "1. Data Model" ("Data rules" and
 *   "Other data in the same file").
 * - specs/014-info-page/design/README.md, sections "Mapping `content.js` to
 *   the data model", "Display rules from the canvas" and "Page copy outside
 *   `content.js`".
 * - specs/014-info-page/plan.md, section "2. Assets" (150KB limit, AVIF and
 *   WebP at 1x and 2x).
 * - specs/014-info-page/implementation-script.md, section "Worklist", tasks
 *   T04 and T06.
 *
 * =============================================================================
 */

import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getMarkerNumber, getProgressSegments, type BuildLayer, type BuildPart } from '@modular-house/ui';
import {
  HOW_WE_BUILD_HERO,
  HOW_WE_BUILD_INTRO,
  HOW_WE_BUILD_PARTS,
  HOW_WE_BUILD_STATS,
} from '../how-we-build-data';

/* =============================================================================
   SECTION 1: CANVAS COPY READER
   ============================================================================= */

/** Directory of this test file, so paths do not depend on the working directory. */
const TEST_DIR = dirname(fileURLToPath(import.meta.url));

/** Absolute path of the canvas copy export (apps/web/src/data/__tests__ -> repository root). */
const CONTENT_JS_PATH = resolve(
  TEST_DIR,
  '../../../../../specs/014-info-page/design/canvas/content.js',
);

/** One layer as stored in content.js. */
interface CanvasLayer {
  id: string;
  name: string;
  mm?: number;
  tag?: string;
  what: string;
  why: string;
  watch: string;
}

/** The parts of content.js that these tests compare against. */
interface CanvasContent {
  floor: CanvasLayer[];
  roof: CanvasLayer[];
  core: CanvasLayer[];
  outside: { render: CanvasLayer[]; clad: CanvasLayer[] };
  inside: { plaster: CanvasLayer[]; panel: CanvasLayer[] };
  highlight: Record<string, object>;
}

/** Narrows an unknown value to a plain object record. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Narrows an unknown value to a canvas layer. */
function isCanvasLayer(value: unknown): value is CanvasLayer {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.what === 'string' &&
    typeof value.why === 'string' &&
    typeof value.watch === 'string' &&
    (value.mm === undefined || typeof value.mm === 'number') &&
    (value.tag === undefined || typeof value.tag === 'string')
  );
}

/** Narrows an unknown value to a list of canvas layers. */
function isCanvasLayerList(value: unknown): value is CanvasLayer[] {
  return Array.isArray(value) && value.every(isCanvasLayer);
}

/** Narrows the parsed content.js object to the fields used by these tests. */
function isCanvasContent(value: unknown): value is CanvasContent {
  if (!isRecord(value) || !isRecord(value.outside) || !isRecord(value.inside)) {
    return false;
  }
  const highlight = value.highlight;
  return (
    isCanvasLayerList(value.floor) &&
    isCanvasLayerList(value.roof) &&
    isCanvasLayerList(value.core) &&
    isCanvasLayerList(value.outside.render) &&
    isCanvasLayerList(value.outside.clad) &&
    isCanvasLayerList(value.inside.plaster) &&
    isCanvasLayerList(value.inside.panel) &&
    isRecord(highlight) &&
    Object.values(highlight).every(isRecord)
  );
}

/**
 * Reads content.js as text and parses the object literal assigned to
 * `window.HWB_CONTENT`. The literal is JSON, so no script from the design
 * folder is executed. The literal ends on the first line that is exactly `};`.
 */
function readCanvasContent(): CanvasContent {
  const source = readFileSync(CONTENT_JS_PATH, 'utf-8');
  const match = /window\.HWB_CONTENT = (\{[\s\S]*?\n\});/.exec(source);
  if (!match) {
    throw new Error('window.HWB_CONTENT was not found in content.js');
  }
  const parsed: unknown = JSON.parse(match[1]);
  if (!isCanvasContent(parsed)) {
    throw new Error('content.js does not have the expected layer structure');
  }
  return parsed;
}

const CANVAS = readCanvasContent();

/* =============================================================================
   SECTION 1B: PUBLIC ASSET READERS
   ============================================================================= */

/** Root of the files served by the web app (apps/web/public). */
const PUBLIC_DIR = resolve(TEST_DIR, '../../../public');

/** Largest allowed drawing file (specs/014-info-page/plan.md, section "2. Assets"). */
const MAX_DRAWING_BYTES = 150 * 1024;

/** Intrinsic dimensions read from a drawing file. */
interface ImageSize {
  width: number;
  height: number;
}

/** Maps a site URL such as '/resource/x.webp' to its file under apps/web/public. */
function toPublicPath(url: string): string {
  return resolve(PUBLIC_DIR, `.${url}`);
}

/**
 * Reads the dimensions of a WebP file from its RIFF header. Supports the
 * lossy ('VP8 '), lossless ('VP8L') and extended ('VP8X') chunk formats.
 */
function readWebpSize(bytes: Buffer): ImageSize {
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
function readAvifSize(bytes: Buffer): ImageSize {
  const typeOffset = bytes.indexOf('ispe', 0, 'ascii');
  if (typeOffset < 4) {
    throw new Error('AVIF file has no ispe property');
  }
  return { width: bytes.readUInt32BE(typeOffset + 8), height: bytes.readUInt32BE(typeOffset + 12) };
}

/** Reads the width and height of an SVG file from its root `viewBox`. */
function readSvgSize(text: string): ImageSize {
  const match = /<svg\b[^>]*\bviewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/.exec(text);
  if (!match) {
    throw new Error('SVG has no viewBox on its root element');
  }
  return { width: Number(match[1]), height: Number(match[2]) };
}

/** Reads the intrinsic size of a drawing by its extension. */
function readDrawingSize(filePath: string): ImageSize {
  if (filePath.endsWith('.svg')) {
    return readSvgSize(readFileSync(filePath, 'utf-8'));
  }
  if (filePath.endsWith('.avif')) {
    return readAvifSize(readFileSync(filePath));
  }
  return readWebpSize(readFileSync(filePath));
}

/** Returns the URLs listed in a `srcset` string, without width descriptors. */
function parseSrcSetUrls(srcSet: string): string[] {
  return srcSet
    .split(',')
    .map((candidate) => candidate.trim().split(/\s+/)[0])
    .filter((url) => url !== '');
}

/* =============================================================================
   SECTION 2: LOOKUP HELPERS
   ============================================================================= */

/** Returns the part with the given id, failing the test when it is missing. */
function getPart(id: string): BuildPart {
  const part = HOW_WE_BUILD_PARTS.find((candidate) => candidate.id === id);
  if (!part) {
    throw new Error(`Part "${id}" is missing`);
  }
  return part;
}

/** Returns the layer with the given id from any part. */
function getLayer(id: string): BuildLayer {
  for (const part of HOW_WE_BUILD_PARTS) {
    const layer = part.layers.find((candidate) => candidate.id === id);
    if (layer) {
      return layer;
    }
  }
  throw new Error(`Layer "${id}" is missing`);
}

/** Returns the canvas layer with the given id from a canvas list. */
function getCanvasLayer(list: ReadonlyArray<CanvasLayer>, id: string): CanvasLayer {
  const layer = list.find((candidate) => candidate.id === id);
  if (!layer) {
    throw new Error(`Canvas layer "${id}" is missing`);
  }
  return layer;
}

/** A/B option markers end in a capital A or B. */
const OPTION_MARKER_PATTERN = /^\d+[AB]$/;

/** Every layer of the page, across all parts. */
const ALL_LAYERS: ReadonlyArray<BuildLayer> = HOW_WE_BUILD_PARTS.flatMap((part) => [...part.layers]);

/* =============================================================================
   SECTION 3: EXPECTED ORDER
   (specs/014-info-page/design/README.md, section "Order and markers")
   ============================================================================= */

const EXPECTED_ORDER: Readonly<Record<string, ReadonlyArray<readonly [string, string]>>> = {
  foundation: [
    ['floor-block', '1'],
    ['floor-screed', '2'],
    ['floor-feps', '3'],
    ['floor-conc', '4'],
    ['floor-dpm', '5'],
    ['floor-sand', '6'],
    ['floor-core', '7'],
    ['floor-earth', '8'],
  ],
  wall: [
    ['walls-clad', '1A'],
    ['walls-render', '1B'],
    ['walls-batten', '2A'],
    ['walls-mesh', '2B'],
    ['walls-eps', '3'],
    ['walls-mem', '4'],
    ['walls-osb1', '5'],
    ['walls-frame', '6'],
    ['walls-wool', '7'],
    ['walls-osb2', '8'],
    ['walls-pb', '9A'],
    ['walls-wp', '9B'],
  ],
  roof: [
    ['roof-epdm', '1'],
    ['roof-deck', '2'],
    ['roof-reps', '3'],
    ['roof-rframe', '4'],
    ['roof-rock', '5'],
    ['roof-rosb', '6'],
    ['roof-rpb', '7'],
  ],
};

/** Option chips per A/B layer (specs/014-info-page/design/README.md, section "Order and markers", Wall). */
const EXPECTED_CHIPS: Readonly<Record<string, string>> = {
  'walls-clad': 'choose 1A or 1B',
  'walls-render': 'choose 1A or 1B',
  'walls-batten': 'goes with 1A',
  'walls-mesh': 'goes with 1B',
  'walls-pb': 'choose 9A or 9B',
  'walls-wp': 'choose 9A or 9B',
};

/** Word used in alt text per part (specs/014-info-page/design/README.md, section "Display rules from the canvas"). */
const ALT_PART_WORD: Readonly<Record<string, string>> = {
  foundation: 'foundation',
  wall: 'wall',
  roof: 'roof',
};

/* =============================================================================
   SECTION 4: STRUCTURE
   ============================================================================= */

describe('HOW_WE_BUILD_PARTS structure', () => {
  it('has the parts foundation, wall and roof, in that order', () => {
    expect(HOW_WE_BUILD_PARTS.map((part) => part.id)).toEqual(['foundation', 'wall', 'roof']);
  });

  it('has 8, 12 and 7 layers', () => {
    expect(HOW_WE_BUILD_PARTS.map((part) => part.layers.length)).toEqual([8, 12, 7]);
  });

  it('has 8, 9 and 7 positions, and as many progress segments', () => {
    const positions = HOW_WE_BUILD_PARTS.map(
      (part) => new Set(part.layers.map((layer) => getMarkerNumber(layer.marker))).size,
    );
    expect(positions).toEqual([8, 9, 7]);
    expect(HOW_WE_BUILD_PARTS.map((part) => getProgressSegments(part.layers))).toEqual(positions);
  });

  it('keeps the canvas reading order and markers exactly', () => {
    HOW_WE_BUILD_PARTS.forEach((part) => {
      expect(part.layers.map((layer) => [layer.id, layer.marker])).toEqual(
        EXPECTED_ORDER[part.id].map(([id, marker]) => [id, marker]),
      );
    });
  });

  it('has unique markers within each part', () => {
    HOW_WE_BUILD_PARTS.forEach((part) => {
      const markers = part.layers.map((layer) => layer.marker);
      expect(new Set(markers).size, part.id).toBe(markers.length);
    });
  });

  it('gives option groups only to A/B layers, with the README chips', () => {
    ALL_LAYERS.forEach((layer) => {
      if (OPTION_MARKER_PATTERN.test(layer.marker)) {
        expect(layer.optionGroup?.chip, layer.id).toBe(EXPECTED_CHIPS[layer.id]);
      } else {
        expect(layer.optionGroup, layer.id).toBeUndefined();
      }
    });
  });

  it('puts both members of an option group on the same numeric marker', () => {
    const numbersByGroup = new Map<string, Set<string>>();
    const membersByGroup = new Map<string, number>();
    ALL_LAYERS.forEach((layer) => {
      if (!layer.optionGroup) return;
      const { groupId } = layer.optionGroup;
      const numbers = numbersByGroup.get(groupId) ?? new Set<string>();
      numbers.add(getMarkerNumber(layer.marker));
      numbersByGroup.set(groupId, numbers);
      membersByGroup.set(groupId, (membersByGroup.get(groupId) ?? 0) + 1);
    });
    expect(numbersByGroup.size).toBe(3);
    numbersByGroup.forEach((numbers, groupId) => expect(numbers.size, groupId).toBe(1));
    membersByGroup.forEach((count, groupId) => expect(count, groupId).toBe(2));
  });

  it('gives every layer exactly one of thicknessMm or tag', () => {
    ALL_LAYERS.forEach((layer) => {
      const hasThickness = layer.thicknessMm !== undefined;
      const hasTag = layer.tag !== undefined && layer.tag !== '';
      expect(hasThickness !== hasTag, layer.id).toBe(true);
    });
  });

  it('uses layer ids that are unique across the page and equal the canvas highlight keys', () => {
    const ids = ALL_LAYERS.map((layer) => layer.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(Object.keys(CANVAS.highlight).sort());
  });
});

/* =============================================================================
   SECTION 5: ILLUSTRATIONS
   ============================================================================= */

describe('HOW_WE_BUILD_PARTS illustrations', () => {
  it('points to /resource/how-we-build/<part>/<layer>.<webp | svg>, with -ab drawings for A/B layers', () => {
    HOW_WE_BUILD_PARTS.forEach((part) => {
      const extension = part.id === 'foundation' ? 'webp' : 'svg';
      part.layers.forEach((layer) => {
        const suffix = OPTION_MARKER_PATTERN.test(layer.marker) ? '-ab' : '';
        expect(layer.illustration.src, layer.id).toBe(
          `/resource/how-we-build/${part.id}/${layer.id}${suffix}.${extension}`,
        );
      });
    });
  });

  it('declares the width and height of the drawing file', () => {
    ALL_LAYERS.forEach((layer) => {
      const size = readDrawingSize(toPublicPath(layer.illustration.src));
      expect({ width: layer.illustration.width, height: layer.illustration.height }, layer.id).toEqual(size);
    });
  });

  it('points every src and srcSet candidate to a file under 150KB in apps/web/public', () => {
    ALL_LAYERS.forEach((layer) => {
      const urls = [layer.illustration.src, ...parseSrcSetUrls(layer.illustration.srcSet ?? '')];
      urls.forEach((url) => {
        const filePath = toPublicPath(url);
        expect(existsSync(filePath), `${layer.id}: ${url}`).toBe(true);
        expect(statSync(filePath).size, `${layer.id}: ${url}`).toBeLessThan(MAX_DRAWING_BYTES);
      });
    });
  });

  it('gives raster drawings a 1x and 2x WebP srcSet with AVIF siblings, and SVG drawings none', () => {
    ALL_LAYERS.forEach((layer) => {
      const { src, srcSet } = layer.illustration;
      if (src.endsWith('.svg')) {
        expect(srcSet, layer.id).toBeUndefined();
        return;
      }
      const urls = parseSrcSetUrls(srcSet ?? '');
      expect(urls, layer.id).toHaveLength(2);
      expect(urls[0], layer.id).toBe(src);
      urls.forEach((url) => {
        const avifPath = toPublicPath(url.replace(/\.webp$/, '.avif'));
        expect(existsSync(avifPath), `${layer.id}: AVIF of ${url}`).toBe(true);
        expect(statSync(avifPath).size, `${layer.id}: AVIF of ${url}`).toBeLessThan(MAX_DRAWING_BYTES);
        expect(readDrawingSize(avifPath), `${layer.id}: AVIF of ${url}`).toEqual(
          readDrawingSize(toPublicPath(url)),
        );
      });
      const [oneX, twoX] = urls.map((url) => readDrawingSize(toPublicPath(url)));
      expect(twoX, layer.id).toEqual({ width: oneX.width * 2, height: oneX.height * 2 });
    });
  });

  it('describes the highlighted layer in the alt text', () => {
    HOW_WE_BUILD_PARTS.forEach((part) => {
      part.layers.forEach((layer) => {
        expect(layer.illustration.alt, layer.id).toBe(
          `${layer.name} highlighted in the ${ALT_PART_WORD[part.id]} build-up`,
        );
      });
    });
  });
});

/* =============================================================================
   SECTION 6: COPY
   ============================================================================= */

describe('HOW_WE_BUILD_PARTS copy', () => {
  it('uses the README tab labels, titles and leads', () => {
    expect(HOW_WE_BUILD_PARTS.map((part) => [part.tabLabel, part.title, part.lead])).toEqual([
      ['Foundation', 'The foundation', 'From the floor surface down to the ground.'],
      ['Wall', 'The walls', 'From the outside of the wall to the inside.'],
      ['Roof', 'The roof', 'From the top of the roof down to your ceiling.'],
    ]);
  });

  it('uses the part summaries, with the 212mm sentence for the wall', () => {
    expect(getPart('foundation').summary).toBe(
      '100mm of insulation and a damp-proof membrane on a concrete base.',
    );
    expect(getPart('wall').summary).toBe(
      '212mm of structure and insulation before finishes \u2014 190mm of it is insulation.',
    );
    expect(getPart('roof').summary).toBe('350mm of insulation under a one-piece rubber roof.');
  });

  it.each([
    ['floor-dpm', () => getCanvasLayer(CANVAS.floor, 'dpm')],
    ['walls-frame', () => getCanvasLayer(CANVAS.core, 'frame')],
    ['roof-epdm', () => getCanvasLayer(CANVAS.roof, 'epdm')],
  ])('copies %s word for word from content.js', (layerId, readCanvas) => {
    const layer = getLayer(layerId);
    const canvas = readCanvas();
    expect({
      name: layer.name,
      thicknessMm: layer.thicknessMm,
      tag: layer.tag,
      whatItIs: layer.whatItIs,
      whyItMatters: layer.whyItMatters,
      questionToAsk: layer.questionToAsk,
    }).toEqual({
      name: canvas.name,
      thicknessMm: canvas.mm,
      tag: canvas.mm === undefined ? canvas.tag : undefined,
      whatItIs: canvas.what,
      whyItMatters: canvas.why,
      questionToAsk: canvas.watch,
    });
  });
});

describe('HOW_WE_BUILD_STATS', () => {
  it('has the four README stats in order', () => {
    expect(HOW_WE_BUILD_STATS.map((stat) => [stat.value, stat.label])).toEqual([
      ['190mm', 'Insulation in every wall'],
      ['350mm', 'Insulation in the roof'],
      ['100mm', 'Insulation under the floor'],
      ['60 yr', 'Structural warranty'],
    ]);
  });

  it('has unique ids', () => {
    const ids = HOW_WE_BUILD_STATS.map((stat) => stat.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('HOW_WE_BUILD_HERO and HOW_WE_BUILD_INTRO', () => {
  it('uses the README hero copy', () => {
    expect(HOW_WE_BUILD_HERO).toEqual({
      kicker: 'How we build',
      title: 'What\u2019s inside every Modular House,',
      titleAccent: 'layer by layer',
      lead: 'Every garden room and extension we build has the same engineered steel structure underneath. Scroll down to see each layer and what it does for you.',
      ctaLabel: 'See What\u2019s Inside',
      ctaHref: '#explore',
      imageAlt: 'Steel frame going up on site',
    });
  });

  it('uses the README explorer intro copy, anchored at the hero call to action', () => {
    expect(HOW_WE_BUILD_INTRO).toEqual({
      sectionId: 'explore',
      kicker: 'Inside the structure',
      heading: 'What\u2019s inside, layer by layer',
      text: 'Choose the foundation, the walls or the roof. Then scroll down to read about each layer \u2014 the picture shows which one you are reading, and the numbers match.',
    });
    expect(HOW_WE_BUILD_HERO.ctaHref).toBe(`#${HOW_WE_BUILD_INTRO.sectionId}`);
  });
});
