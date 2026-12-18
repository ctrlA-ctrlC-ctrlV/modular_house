/**
 * SizeQuotePicker Component
 * =============================================================================
 *
 * PURPOSE:
 * The closing call to action of a product page, on a dark background: a
 * heading and copy with a phone link, a group of size buttons, a live summary
 * of the picked size with its starting price, and a quote button. The
 * component reports the picked size; the page decides what a quote request
 * opens (on the How We Build page, the quick enquiry form).
 *
 * LAYOUT:
 * <section aria-labelledby="<heading id>">
 *   intro:    [kicker] h2 heading, copy ending in the phone link
 *   controls: role="group" of size buttons (aria-pressed), each with
 *             name and "<area>m² · from <price>";
 *             aria-live="polite" summary "<name>, <area>m², from <price>.";
 *             <button type="button"> quote action
 * Desktop places intro (5 of 12 columns) beside the controls (6 columns,
 * from column 7); tablet and phone stack them
 * (specs/014-info-page/design/canvas/PicPageD.dc.html, PicPageT.dc.html,
 * PicPageM2.dc.html, `section id="quote"`).
 *
 * ARCHITECTURE:
 * - Data through props. Sizes and prices come from the caller and are shown
 *   only through `formatPrice`, so the catalogue remains the single source of
 *   prices (specs/014-info-page/plan.md, section "1. Data Model", "Sizes and
 *   prices are not duplicated").
 * - The quote action is a button that calls `onQuoteRequest` with the picked
 *   size id. The component does not know about forms, routes or links
 *   (specs/014-info-page/implementation-script.md, section "Decisions already
 *   made", item 7).
 * - Analytics are injected: `onSizePick` and `onQuoteRequest`
 *   (specs/014-info-page/plan.md, section "Design Principles", item 1).
 * - The picked size is internal state, seeded from `defaultSizeId` on mount.
 *   When the picked id no longer exists in `sizes`, the default (or the first
 *   size) is shown instead.
 * - BEM classes with the `size-quote-picker` prefix.
 *
 * EXTENSION POINTS:
 * - `formatSizeMeta` and `formatSummary` replace the button meta line and the
 *   summary sentence (other wording, other units).
 * - `labels` replaces the summary label; `id` and `className` adapt the
 *   section to other pages.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.2 New components", SizeQuotePicker,
 * and section "3.4 Responsive layout"; specs/014-info-page/design/README.md,
 * section "Page copy outside `content.js`", Quote;
 * specs/014-info-page/implementation-script.md, section "Worklist", task T15.
 *
 * =============================================================================
 */

import React, { useId, useState } from 'react';
import './SizeQuotePicker.css';

/* =============================================================================
   SECTION 1: TYPE DEFINITIONS
   ============================================================================= */

/**
 * One size that can be quoted. `QuoteSize` in apps/web/src/types/how-we-build.ts
 * has these fields (and more), so the page's sizes are accepted without
 * conversion.
 */
export interface QuoteSizeOption {
  /** Stable identifier passed to the callbacks, e.g. a product slug. */
  id: string;
  /** Display name, e.g. 'The Studio'. */
  name: string;
  /** Floor area in square metres. */
  areaM2: number;
  /** Starting price in cents; formatted by `formatPrice`. */
  priceCents: number;
}

/** A telephone number as shown and as dialled. */
export interface QuotePhoneLink {
  /** Number as displayed, e.g. '+353 83 028 0000'. */
  display: string;
  /** Link target, a `tel:` URI, e.g. 'tel:+353830280000'. */
  href: string;
}

/** Fixed texts of the picker that are not passed as individual props. */
export interface SizeQuotePickerLabels {
  /** Label above the summary sentence. */
  summary: string;
}

/** Formats a size into a line of text, given its already formatted price. */
export type QuoteSizeFormatter = (size: QuoteSizeOption, formattedPrice: string) => string;

/** Labels used by the How We Build page (specs/014-info-page/design/README.md, section "Page copy outside `content.js`", Quote). */
export const DEFAULT_SIZE_QUOTE_PICKER_LABELS: Readonly<SizeQuotePickerLabels> = {
  summary: 'Your quote request',
};

/** Default meta line of a size button: '<area>m² · from <price>'. */
export const formatDefaultSizeMeta: QuoteSizeFormatter = (size, formattedPrice) =>
  `${size.areaM2}m² · from ${formattedPrice}`;

/** Default summary sentence: '<name>, <area>m², from <price>.'. */
export const formatDefaultQuoteSummary: QuoteSizeFormatter = (size, formattedPrice) =>
  `${size.name}, ${size.areaM2}m², from ${formattedPrice}.`;

/** Props of the SizeQuotePicker component. */
export interface SizeQuotePickerProps {
  /** Short line above the heading. */
  kicker: string;
  /** Section heading, rendered as an `h2`. */
  heading: string;
  /** Paragraph under the heading; the phone link and a full stop follow it. */
  copy: string;
  /** Phone number linked at the end of `copy`. */
  phone: QuotePhoneLink;
  /** Accessible name of the size button group, e.g. 'Garden room size'. */
  groupLabel: string;
  /** Sizes to choose from, in display order. */
  sizes: ReadonlyArray<QuoteSizeOption>;
  /** Id of the size pressed on first render; an unknown id falls back to the first size. */
  defaultSizeId: string;
  /** Formats a price in cents for display, e.g. 123_400 -> '€1,234'. */
  formatPrice: (cents: number) => string;
  /** Text of the quote button, e.g. 'Get a Free Quote'. */
  ctaLabel: string;
  /**
   * Called when the visitor picks a different size.
   * @default undefined
   */
  onSizePick?: (sizeId: string) => void;
  /** Called when the quote button is pressed, with the picked size id. */
  onQuoteRequest: (sizeId: string) => void;
  /**
   * Formats the second line of each size button.
   * @default formatDefaultSizeMeta
   */
  formatSizeMeta?: QuoteSizeFormatter;
  /**
   * Formats the summary sentence of the picked size.
   * @default formatDefaultQuoteSummary
   */
  formatSummary?: QuoteSizeFormatter;
  /**
   * Fixed texts of the picker.
   * @default DEFAULT_SIZE_QUOTE_PICKER_LABELS
   */
  labels?: Readonly<SizeQuotePickerLabels>;
  /**
   * `id` of the section element, for in-page links.
   * @default undefined
   */
  id?: string;
  /**
   * Optional class name appended to the root element.
   * @default undefined
   */
  className?: string;
}

/* =============================================================================
   SECTION 2: SELECTION HELPERS
   ============================================================================= */

/**
 * Resolves the size to show as picked: the size with `pickedId`, else the
 * size with `defaultSizeId`, else the first size, else null for an empty list.
 */
function resolvePickedSize(
  sizes: ReadonlyArray<QuoteSizeOption>,
  pickedId: string,
  defaultSizeId: string,
): QuoteSizeOption | null {
  return (
    sizes.find((size) => size.id === pickedId) ?? sizes.find((size) => size.id === defaultSizeId) ?? sizes[0] ?? null
  );
}

/* =============================================================================
   SECTION 3: COMPONENT IMPLEMENTATION
   ============================================================================= */

/**
 * SizeQuotePicker
 *
 * @param props - Configuration conforming to SizeQuotePickerProps.
 * @returns A `<section>` with the size group, summary and quote button.
 */
export const SizeQuotePicker: React.FC<SizeQuotePickerProps> = ({
  kicker,
  heading,
  copy,
  phone,
  groupLabel,
  sizes,
  defaultSizeId,
  formatPrice,
  ctaLabel,
  onSizePick,
  onQuoteRequest,
  formatSizeMeta = formatDefaultSizeMeta,
  formatSummary = formatDefaultQuoteSummary,
  labels = DEFAULT_SIZE_QUOTE_PICKER_LABELS,
  id,
  className,
}) => {
  const headingId = `${useId()}-heading`;
  const [pickedId, setPickedId] = useState(defaultSizeId);

  /* Derived on every render, so a change to `sizes` (e.g. a new price) shows at once. */
  const pickedSize = resolvePickedSize(sizes, pickedId, defaultSizeId);

  const handlePick = (sizeId: string): void => {
    if (sizeId === pickedSize?.id) {
      return;
    }
    setPickedId(sizeId);
    onSizePick?.(sizeId);
  };

  const handleQuoteRequest = (): void => {
    if (pickedSize !== null) {
      onQuoteRequest(pickedSize.id);
    }
  };

  const rootClassName = ['size-quote-picker', className ?? ''].filter(Boolean).join(' ');

  return (
    <section id={id} className={rootClassName} aria-labelledby={headingId}>
      <div className="size-quote-picker__inner">
        <div className="size-quote-picker__intro">
          <p className="size-quote-picker__kicker">{kicker}</p>
          <h2 id={headingId} className="size-quote-picker__heading">
            {heading}
          </h2>
          <p className="size-quote-picker__copy">
            {copy}{' '}
            <a className="size-quote-picker__phone" href={phone.href}>
              {phone.display}
            </a>
            .
          </p>
        </div>

        <div className="size-quote-picker__controls">
          {sizes.length > 0 && (
            <div className="size-quote-picker__sizes" role="group" aria-label={groupLabel}>
              {sizes.map((size) => {
                const isPicked = size.id === pickedSize?.id;
                return (
                  <button
                    key={size.id}
                    type="button"
                    className={['size-quote-picker__size', isPicked ? 'size-quote-picker__size--picked' : '']
                      .filter(Boolean)
                      .join(' ')}
                    aria-pressed={isPicked}
                    onClick={() => handlePick(size.id)}
                  >
                    <span className="size-quote-picker__size-name">{size.name}</span>
                    <span className="size-quote-picker__size-meta">
                      {formatSizeMeta(size, formatPrice(size.priceCents))}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Announces the new summary politely after each pick. */}
          <div className="size-quote-picker__summary" aria-live="polite">
            <p className="size-quote-picker__summary-label">{labels.summary}</p>
            <p className="size-quote-picker__summary-text">
              {pickedSize !== null ? formatSummary(pickedSize, formatPrice(pickedSize.priceCents)) : ''}
            </p>
          </div>

          <div className="size-quote-picker__action">
            <button
              type="button"
              className="size-quote-picker__cta"
              onClick={handleQuoteRequest}
              disabled={pickedSize === null}
            >
              {ctaLabel}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
