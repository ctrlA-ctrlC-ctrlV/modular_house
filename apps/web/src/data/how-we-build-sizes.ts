/**
 * How We Build Page -- Quote Sizes Selector
 * =============================================================================
 *
 * PURPOSE:
 * Derives the sizes offered by the /how-we-build size picker from the product
 * catalogue, and formats the room size text that pre-fills the quick enquiry
 * form when the visitor presses "Get a Free Quote".
 *
 * ARCHITECTURE:
 * - The catalogue (`CONFIGURATOR_PRODUCTS` in configurator-products.ts) is the
 *   single source of names, areas and prices. This module projects each
 *   product to a `QuoteSize` and stores nothing itself, so a catalogue change
 *   reaches the page without a page edit (specs/014-info-page/plan.md, section
 *   "1. Data Model", "Sizes and prices are not duplicated";
 *   specs/014-info-page/fixing_old_bugs/improvement-plan.md, section
 *   "2. Correct the prices given to Google").
 * - "Get a Free Quote" opens the quick enquiry form with the picked size in
 *   "Preferred Room Size" (specs/014-info-page/implementation-script.md,
 *   section "Decisions already made", item 7); `formatRoomSizeLabel` produces
 *   that text.
 * - No React imports and no imports from @modular-house/ui; the module is
 *   plain data logic and can be read from any build context.
 *
 * EXTENSION POINTS:
 * - A new product in the catalogue becomes a new size automatically.
 * - `selectQuoteSizes` accepts any product list, so a filtered or future
 *   catalogue can be passed without changing this module.
 *
 * =============================================================================
 */

import { CONFIGURATOR_PRODUCTS } from './configurator-products';
import type { HydratedProduct } from '../types/garden-room';
import type { QuoteSize } from '../types/how-we-build';

/**
 * Size selected when the picker first renders: The Studio
 * (specs/014-info-page/design/README.md, section "Page copy outside
 * `content.js`", Quote).
 */
export const DEFAULT_QUOTE_SIZE_ID = 'studio-25';

/**
 * Projects catalogue products to quote sizes, preserving catalogue order.
 *
 * @param products - Products to offer; defaults to the full catalogue.
 * @returns One size per product, with `inStock` false when the product does
 *   not set the flag.
 */
export function selectQuoteSizes(
  products: ReadonlyArray<HydratedProduct> = CONFIGURATOR_PRODUCTS,
): ReadonlyArray<QuoteSize> {
  return products.map((product) => ({
    id: product.slug,
    name: product.name,
    areaM2: product.dimensions.areaM2,
    priceCents: product.basePriceCentsInclVat,
    inStock: product.inStock === true,
  }));
}

/**
 * Formats the text placed in the enquiry form's "Preferred Room Size" field,
 * e.g. 'The Studio (25m²)'.
 *
 * @param size - The picked size; only its name and area are read.
 */
export function formatRoomSizeLabel(size: Pick<QuoteSize, 'name' | 'areaM2'>): string {
  return `${size.name} (${size.areaM2}m\u00b2)`;
}
