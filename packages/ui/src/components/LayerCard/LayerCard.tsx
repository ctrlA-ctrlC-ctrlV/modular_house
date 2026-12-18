/**
 * LayerCard Component
 * =============================================================================
 *
 * PURPOSE:
 * Presents one construction layer in the layer explorer list: its numbered
 * name, its thickness or descriptor, an option note for A/B finish choices,
 * and three short answers (what it is, why it matters, what to ask a
 * builder).
 *
 * LAYOUT:
 * <article id="<layer id>">
 *   header: h3 "<marker>. <name>", meta line "<n>mm" or tag [· option note]
 *   dl:     three dt/dd pairs, in reading order
 * The desktop layout places the header in a 300px column beside the list;
 * tablet and phone stack them (specs/014-info-page/plan.md, section "3.4
 * Responsive layout").
 *
 * ARCHITECTURE:
 * - Presentational and stateless: the explorer decides which layer is
 *   current and passes `isCurrent`.
 * - The `id` doubles as the deep-link target (`#walls-frame`); the card's
 *   `scroll-margin-top` reads `--layer-explorer-scroll-offset`, which the
 *   sticky panel sets to its own height, so a linked card is not hidden
 *   under the panel.
 * - BEM classes with the `layer-card` prefix.
 *
 * EXTENSION POINTS:
 * - `labels` replaces the three description terms for other pages.
 * - New layer fields are added to BuildLayer and rendered here without
 *   changing the props.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.2 New components", LayerCard;
 * specs/014-info-page/design/README.md, section "Display rules from the
 * canvas" (heading "<marker>. <name>", chip "<mm>mm" or tag, then the option
 * note).
 *
 * =============================================================================
 */

import React from 'react';
import type { BuildLayer } from '../LayerExplorer/layer-explorer.types';
import './LayerCard.css';

/* =============================================================================
   SECTION 1: TYPE DEFINITIONS
   ============================================================================= */

/** Terms of the three description pairs. */
export interface LayerCardLabels {
  /** Term for `BuildLayer.whatItIs`. */
  whatItIs: string;
  /** Term for `BuildLayer.whyItMatters`. */
  whyItMatters: string;
  /** Term for `BuildLayer.questionToAsk`. */
  questionToAsk: string;
}

/** Description terms used by the How We Build page. */
export const DEFAULT_LAYER_CARD_LABELS: LayerCardLabels = {
  whatItIs: 'What it is',
  whyItMatters: 'Why it matters to you',
  questionToAsk: 'Question to ask any builder',
};

/** Props of the LayerCard component. */
export interface LayerCardProps {
  /** Layer to present. */
  layer: BuildLayer;
  /** Whether this layer is the one currently being read; sets `aria-current`. */
  isCurrent: boolean;
  /**
   * Terms of the three description pairs.
   * @default DEFAULT_LAYER_CARD_LABELS
   */
  labels?: LayerCardLabels;
  /**
   * Optional class name appended to the root element.
   * @default undefined
   */
  className?: string;
}

/* =============================================================================
   SECTION 2: DISPLAY HELPERS
   ============================================================================= */

/**
 * Returns the measure shown under the name: '<n>mm' when a thickness is set,
 * otherwise the tag, otherwise null.
 */
function formatMeasure(layer: BuildLayer): string | null {
  if (layer.thicknessMm !== undefined) {
    return `${layer.thicknessMm}mm`;
  }
  return layer.tag ?? null;
}

/* =============================================================================
   SECTION 3: COMPONENT IMPLEMENTATION
   ============================================================================= */

/**
 * LayerCard
 *
 * @param props - Configuration conforming to LayerCardProps.
 * @returns An `<article>` describing one layer.
 */
export const LayerCard: React.FC<LayerCardProps> = ({
  layer,
  isCurrent,
  labels = DEFAULT_LAYER_CARD_LABELS,
  className,
}) => {
  const measure = formatMeasure(layer);
  const rootClassName = ['layer-card', isCurrent ? 'layer-card--current' : '', className ?? '']
    .filter(Boolean)
    .join(' ');

  /** Description pairs in reading order. */
  const descriptions: ReadonlyArray<readonly [string, string]> = [
    [labels.whatItIs, layer.whatItIs],
    [labels.whyItMatters, layer.whyItMatters],
    [labels.questionToAsk, layer.questionToAsk],
  ];

  return (
    <article id={layer.id} className={rootClassName} aria-current={isCurrent ? 'true' : undefined}>
      <header className="layer-card__header">
        <h3 className="layer-card__name">{`${layer.marker}. ${layer.name}`}</h3>
        {(measure !== null || layer.optionGroup) && (
          <p className="layer-card__meta">
            {measure !== null && <span className="layer-card__measure">{measure}</span>}
            {layer.optionGroup && <span className="layer-card__option">{layer.optionGroup.chip}</span>}
          </p>
        )}
      </header>
      <dl className="layer-card__details">
        {descriptions.map(([term, description]) => (
          <React.Fragment key={term}>
            <dt className="layer-card__term">{term}</dt>
            <dd className="layer-card__description">{description}</dd>
          </React.Fragment>
        ))}
      </dl>
    </article>
  );
};
