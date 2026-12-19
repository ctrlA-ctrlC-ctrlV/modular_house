/**
 * Layer Explorer Utility Tests
 * =============================================================================
 *
 * PURPOSE:
 * Validates the pure helpers that derive marker numbers, progress segment
 * counts, segment positions and part labels from explorer data. The helpers
 * are exercised against three shapes taken from the How We Build page:
 *
 * - Plain markers only (the Foundation shape: markers 1 to 8).
 * - A/B option markers that share one progress segment (the Wall shape:
 *   12 layers in 9 positions, with A/B options at positions 1, 2 and 9).
 * - A part without any option groups (the Roof shape: markers 1 to 7).
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "1. Data Model" ("Data rules");
 * specs/014-info-page/implementation-script.md, section "Worklist", task T02.
 *
 * ENVIRONMENT:
 * Vitest browser mode (Playwright, Chromium), as configured in
 * packages/ui/vite.config.ts. No DOM is required by these tests.
 *
 * =============================================================================
 */

import { describe, it, expect } from 'vitest';
import {
  formatPartLabel,
  getMarkerNumber,
  getProgressSegments,
  getSegmentIndex,
} from './layer-explorer.utils';
import type { BuildLayer } from './layer-explorer.types';

/* =============================================================================
   SECTION 1: FIXTURES
   ============================================================================= */

/**
 * Builds a minimal layer with the given id and marker. Text fields are filled
 * with fixed strings because the helpers read only `id` and `marker`.
 */
function makeLayer(id: string, marker: string): BuildLayer {
  return {
    id,
    marker,
    name: `Layer ${id}`,
    tag: 'Fixture',
    whatItIs: 'Fixture text.',
    whyItMatters: 'Fixture text.',
    questionToAsk: 'Fixture text.',
    illustration: { src: `/fixture/${id}.svg`, width: 10, height: 10, alt: `Layer ${id}` },
  };
}

/** Foundation shape: eight plain markers, no option groups. */
const FOUNDATION_LAYERS: ReadonlyArray<BuildLayer> = ['1', '2', '3', '4', '5', '6', '7', '8'].map(
  (marker) => makeLayer(`floor-${marker}`, marker),
);

/** Wall shape: twelve layers in nine positions, A/B options at 1, 2 and 9. */
const WALL_LAYERS: ReadonlyArray<BuildLayer> = [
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
].map(([id, marker]) => makeLayer(id, marker));

/** Roof shape: seven plain markers, no option groups. */
const ROOF_LAYERS: ReadonlyArray<BuildLayer> = ['1', '2', '3', '4', '5', '6', '7'].map((marker) =>
  makeLayer(`roof-${marker}`, marker),
);

/* =============================================================================
   SECTION 2: getMarkerNumber
   ============================================================================= */

describe('getMarkerNumber', () => {
  it('returns a plain marker unchanged', () => {
    expect(getMarkerNumber('4')).toBe('4');
    expect(getMarkerNumber('12')).toBe('12');
  });

  it('strips the option letter from an A/B marker', () => {
    expect(getMarkerNumber('1A')).toBe('1');
    expect(getMarkerNumber('9B')).toBe('9');
  });
});

/* =============================================================================
   SECTION 3: getProgressSegments
   ============================================================================= */

describe('getProgressSegments', () => {
  it('counts one segment per plain marker', () => {
    expect(getProgressSegments(FOUNDATION_LAYERS)).toBe(8);
  });

  it('counts A/B options that share a number as one segment', () => {
    expect(WALL_LAYERS).toHaveLength(12);
    expect(getProgressSegments(WALL_LAYERS)).toBe(9);
  });

  it('counts a part with no option groups by its layers', () => {
    expect(getProgressSegments(ROOF_LAYERS)).toBe(7);
  });

  it('returns zero for an empty part', () => {
    expect(getProgressSegments([])).toBe(0);
  });
});

/* =============================================================================
   SECTION 4: getSegmentIndex
   ============================================================================= */

describe('getSegmentIndex', () => {
  it('returns the zero-based segment of a plain marker', () => {
    expect(getSegmentIndex(FOUNDATION_LAYERS, 'floor-1')).toBe(0);
    expect(getSegmentIndex(FOUNDATION_LAYERS, 'floor-5')).toBe(4);
    expect(getSegmentIndex(ROOF_LAYERS, 'roof-7')).toBe(6);
  });

  it('places both members of an option group in the same segment', () => {
    expect(getSegmentIndex(WALL_LAYERS, 'walls-clad')).toBe(0);
    expect(getSegmentIndex(WALL_LAYERS, 'walls-render')).toBe(0);
    expect(getSegmentIndex(WALL_LAYERS, 'walls-batten')).toBe(1);
    expect(getSegmentIndex(WALL_LAYERS, 'walls-mesh')).toBe(1);
    expect(getSegmentIndex(WALL_LAYERS, 'walls-eps')).toBe(2);
    expect(getSegmentIndex(WALL_LAYERS, 'walls-pb')).toBe(8);
    expect(getSegmentIndex(WALL_LAYERS, 'walls-wp')).toBe(8);
  });

  it('returns -1 for a layer id that is not in the part', () => {
    expect(getSegmentIndex(WALL_LAYERS, 'floor-1')).toBe(-1);
  });
});

/* =============================================================================
   SECTION 5: formatPartLabel
   ============================================================================= */

describe('formatPartLabel', () => {
  it('formats a zero-based part index as a one-based label', () => {
    expect(formatPartLabel(0, 3)).toBe('Part 1 of 3');
    expect(formatPartLabel(2, 3)).toBe('Part 3 of 3');
  });
});
