/**
 * How We Build -- Quote Sizes Selector Tests
 * =============================================================================
 *
 * PURPOSE:
 * Verifies that the sizes offered by the /how-we-build size picker are
 * derived from the product catalogue (`CONFIGURATOR_PRODUCTS`) rather than
 * typed into page data, so a catalogue price change reaches the page without
 * any How We Build edit and without any How We Build test failing.
 *
 * RULES CHECKED:
 * - One size per catalogue product, in catalogue order.
 * - Id, name, area, price and stock flag equal the product data.
 * - The selector follows a changed catalogue (a modified copy is passed in;
 *   the real catalogue is never mutated).
 * - The default size id exists.
 * - The room size label format used to pre-fill the enquiry form.
 * - No price literal appears in any How We Build source file.
 *
 * SOURCES:
 * - specs/014-info-page/plan.md, section "1. Data Model" ("Sizes and prices
 *   are not duplicated").
 * - specs/014-info-page/fixing_old_bugs/improvement-plan.md, section
 *   "2. Correct the prices given to Google".
 * - specs/014-info-page/design/README.md, section "Page copy outside
 *   `content.js`", Quote (default size The Studio).
 * - specs/014-info-page/implementation-script.md, section "Decisions already
 *   made", item 7; section "Worklist", task T05.
 *
 * =============================================================================
 */

import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIGURATOR_PRODUCTS } from '../configurator-products';
import {
  DEFAULT_QUOTE_SIZE_ID,
  formatRoomSizeLabel,
  selectQuoteSizes,
} from '../how-we-build-sizes';

/** Directory of this test file, so paths do not depend on the working directory. */
const TEST_DIR = dirname(fileURLToPath(import.meta.url));

/** Root of the web application's source tree. */
const SRC_DIR = resolve(TEST_DIR, '../..');

/**
 * Patterns that indicate a hard-coded price. The list errs on the side of
 * false positives: the thousands-separated pattern would also flag a
 * dimension such as "2,400 mm", which How We Build copy writes without a
 * separator ("190mm"), so any such hit is a prompt to review the text.
 *
 * - A euro sign, its escape, or the words EUR / euro next to a number.
 * - A thousands-separated amount (`43,450`) or numeric separator (`4_345_000`).
 * - Any number of five or more digits (a cents value such as `4345000`).
 * - A number assigned to a price field, in an object (`price: 1`) or a JSX
 *   attribute (`priceCents={1}`).
 */
const PRICE_LITERAL_PATTERNS: ReadonlyArray<RegExp> = [
  /€\s?\d/,
  /\\u20ac\s?\d/i,
  /\bEUR\s?\d/,
  /\d\s?euros?\b/i,
  /\b\d{1,3}(?:,\d{3})+\b/,
  /\b\d{1,3}(?:_\d{3})+\b/,
  /\b\d{5,}\b/,
  /price\w*\s*[:=]\s*\{?\s*\d/i,
];

/**
 * Lists the How We Build source files: every file under src/ whose name
 * contains "how-we-build" or "HowWeBuild", excluding tests.
 */
function listHowWeBuildSourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      return entry === '__tests__' || entry === 'test' ? [] : listHowWeBuildSourceFiles(fullPath);
    }
    const isPageFile = /how-we-build|HowWeBuild/.test(entry);
    const isTest = /\.test\.tsx?$/.test(entry);
    return isPageFile && !isTest ? [fullPath] : [];
  });
}

describe('selectQuoteSizes', () => {
  it('returns one size per catalogue product, in catalogue order', () => {
    expect(selectQuoteSizes().map((size) => size.id)).toEqual(
      CONFIGURATOR_PRODUCTS.map((product) => product.slug),
    );
  });

  it('copies name, area, price and stock flag from the product data', () => {
    expect(selectQuoteSizes()).toEqual(
      CONFIGURATOR_PRODUCTS.map((product) => ({
        id: product.slug,
        name: product.name,
        areaM2: product.dimensions.areaM2,
        priceCents: product.basePriceCentsInclVat,
        inStock: product.inStock === true,
      })),
    );
  });

  it('follows a changed catalogue price without any page edit', () => {
    const [first, ...rest] = CONFIGURATOR_PRODUCTS;
    const repriced = [{ ...first, basePriceCentsInclVat: first.basePriceCentsInclVat + 100 }, ...rest];

    const [firstSize] = selectQuoteSizes(repriced);
    expect(firstSize.priceCents).toBe(first.basePriceCentsInclVat + 100);
  });

  it('treats a product without a stock flag as not in stock', () => {
    const [first] = CONFIGURATOR_PRODUCTS;
    const unflagged = { ...first, inStock: undefined };

    expect(selectQuoteSizes([unflagged])[0].inStock).toBe(false);
  });
});

describe('DEFAULT_QUOTE_SIZE_ID', () => {
  it('is studio-25 and names a catalogue product', () => {
    expect(DEFAULT_QUOTE_SIZE_ID).toBe('studio-25');
    expect(selectQuoteSizes().some((size) => size.id === DEFAULT_QUOTE_SIZE_ID)).toBe(true);
  });
});

describe('formatRoomSizeLabel', () => {
  it('formats the name and area as the enquiry form room size', () => {
    const studio = selectQuoteSizes().find((size) => size.id === 'studio-25');
    expect(studio).toBeDefined();
    if (!studio) return;

    expect(formatRoomSizeLabel(studio)).toBe('The Studio (25m\u00b2)');
  });

  it('follows the catalogue name and area', () => {
    expect(formatRoomSizeLabel({ name: 'The Compact', areaM2: 15 })).toBe('The Compact (15m\u00b2)');
  });
});

describe('How We Build source files', () => {
  it('contain no price literal', () => {
    const files = listHowWeBuildSourceFiles(SRC_DIR);
    expect(files.length).toBeGreaterThan(0);

    files.forEach((file) => {
      const source = readFileSync(file, 'utf-8');
      PRICE_LITERAL_PATTERNS.forEach((pattern) => {
        expect(pattern.test(source), `${file} matches ${pattern}`).toBe(false);
      });
    });
  });
});
