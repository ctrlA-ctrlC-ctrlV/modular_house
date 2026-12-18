/**
 * Layer Explorer Utilities
 * =============================================================================
 *
 * PURPOSE:
 * Pure helpers that derive presentation values from explorer data, so that
 * no derived value (segment counts, part labels) has to be typed into a data
 * file by hand.
 *
 * MARKER MODEL:
 * A layer marker is a number, optionally followed by an option letter:
 * '4' is a plain layer, '1A' and '1B' are two mutually exclusive finishes at
 * position 1. The numeric part identifies the position; positions, not
 * layers, drive the segmented progress bar.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "1. Data Model" ("Data rules");
 * specs/014-info-page/design/README.md, section "Display rules from the canvas".
 *
 * =============================================================================
 */

import type { BuildLayer } from './layer-explorer.types';

/** Leading digits of a marker; the remainder is the option letter, if any. */
const MARKER_NUMBER_PATTERN = /^\d+/;

/**
 * Returns the numeric position of a marker: '1A' gives '1', '12' gives '12'.
 * A marker without leading digits is returned unchanged, so a malformed value
 * still forms its own segment instead of merging with another.
 *
 * @param marker - Marker label as stored on a layer.
 * @returns The numeric part of the marker, as a string.
 */
export function getMarkerNumber(marker: string): string {
  const match = MARKER_NUMBER_PATTERN.exec(marker);
  return match ? match[0] : marker;
}

/**
 * Lists the distinct marker numbers of a part in order of first appearance.
 * Shared by the segment count and the segment lookup so both agree.
 */
function listMarkerNumbers(layers: ReadonlyArray<Pick<BuildLayer, 'marker'>>): string[] {
  const numbers: string[] = [];
  for (const layer of layers) {
    const markerNumber = getMarkerNumber(layer.marker);
    if (!numbers.includes(markerNumber)) {
      numbers.push(markerNumber);
    }
  }
  return numbers;
}

/**
 * Returns the number of progress segments for a part: one per distinct
 * marker number, so the two members of an A/B option count once.
 *
 * @param layers - Layers of one part, in reading order.
 * @returns The segment count; zero for an empty part.
 */
export function getProgressSegments(layers: ReadonlyArray<Pick<BuildLayer, 'marker'>>): number {
  return listMarkerNumbers(layers).length;
}

/**
 * Returns the zero-based progress segment of a layer. Both members of an
 * option group return the same index.
 *
 * @param layers - Layers of one part, in reading order.
 * @param layerId - Id of the layer to locate.
 * @returns The segment index, or -1 when the id is not in `layers`.
 */
export function getSegmentIndex(
  layers: ReadonlyArray<Pick<BuildLayer, 'id' | 'marker'>>,
  layerId: string,
): number {
  const layer = layers.find((candidate) => candidate.id === layerId);
  if (!layer) {
    return -1;
  }
  return listMarkerNumbers(layers).indexOf(getMarkerNumber(layer.marker));
}

/**
 * Formats the position of a part among all parts: (0, 3) gives 'Part 1 of 3'.
 *
 * @param index - Zero-based position of the part.
 * @param total - Number of parts.
 * @returns The one-based label shown in the panel.
 */
export function formatPartLabel(index: number, total: number): string {
  return `Part ${index + 1} of ${total}`;
}
