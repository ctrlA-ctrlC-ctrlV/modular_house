/**
 * LayerCard Unit Tests
 * =============================================================================
 *
 * PURPOSE:
 * Validates the markup contract of `LayerCard`: one `article` per layer with
 * the layer id, a numbered `h3`, the thickness or the tag, the option chip
 * only for A/B layers, a three-pair description list in reading order, the
 * current-layer state, and a scroll margin taken from the custom property
 * that the sticky panel writes.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.2 New components", LayerCard;
 * specs/014-info-page/design/README.md, section "Display rules from the
 * canvas"; specs/014-info-page/implementation-script.md, section "Worklist",
 * task T08.
 *
 * ENVIRONMENT:
 * Vitest browser mode (Playwright, Chromium).
 *
 * =============================================================================
 */

import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { LayerCard } from './LayerCard';
import type { BuildLayer } from '../LayerExplorer/layer-explorer.types';

/* =============================================================================
   FIXTURES
   ============================================================================= */

/** A plain layer with a thickness. */
const FRAME_LAYER: BuildLayer = {
  id: 'walls-frame',
  marker: '6',
  name: 'Light steel frame',
  thicknessMm: 90,
  whatItIs: 'The skeleton of the building.',
  whyItMatters: 'Steel does not rot.',
  questionToAsk: 'Ask what the frame is made of.',
  illustration: { src: '/fixture/frame.svg', width: 539, height: 598, alt: 'Frame highlighted' },
};

/** A tagged layer without a thickness. */
const MEMBRANE_LAYER: BuildLayer = {
  id: 'walls-mem',
  marker: '4',
  name: 'Breather membrane',
  tag: 'Weather layer',
  whatItIs: 'A thin sheet.',
  whyItMatters: 'It keeps rain off.',
  questionToAsk: 'Ask whether there is one.',
  illustration: { src: '/fixture/mem.svg', width: 539, height: 598, alt: 'Membrane highlighted' },
};

/** An A/B option layer. */
const CLADDING_LAYER: BuildLayer = {
  id: 'walls-clad',
  marker: '1A',
  name: 'Composite cladding',
  tag: 'Outer finish',
  whatItIs: 'Composite boards.',
  whyItMatters: 'No staining needed.',
  questionToAsk: 'Ask what upkeep is needed.',
  illustration: { src: '/fixture/clad-ab.svg', width: 539, height: 598, alt: 'Cladding highlighted' },
  optionGroup: { groupId: 'wall-outer-finish', chip: 'choose 1A or 1B' },
};

/** Returns the single `article` rendered by the card. */
function getArticle(container: HTMLElement): HTMLElement {
  const article = container.querySelector('article');
  if (!article) {
    throw new Error('No article rendered');
  }
  return article;
}

/* =============================================================================
   TESTS
   ============================================================================= */

describe('LayerCard', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders one article whose id is the layer id, headed "<marker>. <name>"', () => {
    const { container } = render(<LayerCard layer={FRAME_LAYER} isCurrent={false} />);

    const article = getArticle(container);
    expect(container.querySelectorAll('article')).toHaveLength(1);
    expect(article.id).toBe('walls-frame');
    expect(article.querySelector('h3')?.textContent).toBe('6. Light steel frame');
  });

  it('shows the thickness as "<n>mm" and no tag when a thickness is set', () => {
    const { container } = render(<LayerCard layer={FRAME_LAYER} isCurrent={false} />);

    expect(container.querySelector('.layer-card__measure')?.textContent).toBe('90mm');
  });

  it('shows the tag when there is no thickness', () => {
    const { container } = render(<LayerCard layer={MEMBRANE_LAYER} isCurrent={false} />);

    expect(container.querySelector('.layer-card__measure')?.textContent).toBe('Weather layer');
  });

  it('shows the tag only when there is no thickness, even if both are set', () => {
    const both: BuildLayer = { ...FRAME_LAYER, tag: 'Structure' };
    const { container } = render(<LayerCard layer={both} isCurrent={false} />);

    expect(container.querySelector('.layer-card__measure')?.textContent).toBe('90mm');
    expect(container.textContent).not.toContain('Structure');
  });

  it('renders the option chip only for a layer with an option group', () => {
    const plain = render(<LayerCard layer={FRAME_LAYER} isCurrent={false} />);
    expect(plain.container.querySelector('.layer-card__option')).toBeNull();
    cleanup();

    const option = render(<LayerCard layer={CLADDING_LAYER} isCurrent={false} />);
    expect(option.container.querySelector('.layer-card__option')?.textContent).toBe('choose 1A or 1B');
  });

  it('lists "What it is", "Why it matters to you" and "Question to ask any builder" in order', () => {
    const { container } = render(<LayerCard layer={FRAME_LAYER} isCurrent={false} />);

    const list = container.querySelector('dl');
    expect(list).not.toBeNull();
    const terms = Array.from(container.querySelectorAll('dl > dt')).map((node) => node.textContent);
    const details = Array.from(container.querySelectorAll('dl > dd')).map((node) => node.textContent);
    expect(terms).toEqual(['What it is', 'Why it matters to you', 'Question to ask any builder']);
    expect(details).toEqual([FRAME_LAYER.whatItIs, FRAME_LAYER.whyItMatters, FRAME_LAYER.questionToAsk]);
    // Each term is directly followed by its description.
    Array.from(container.querySelectorAll('dl > dt')).forEach((term) => {
      expect(term.nextElementSibling?.tagName).toBe('DD');
    });
  });

  it('accepts other description labels for reuse on other pages', () => {
    const { container } = render(
      <LayerCard
        layer={FRAME_LAYER}
        isCurrent={false}
        labels={{ whatItIs: 'Purpose', whyItMatters: 'Benefit', questionToAsk: 'Check' }}
      />,
    );

    const terms = Array.from(container.querySelectorAll('dl > dt')).map((node) => node.textContent);
    expect(terms).toEqual(['Purpose', 'Benefit', 'Check']);
  });

  it('marks the current layer with aria-current and a BEM modifier', () => {
    const current = render(<LayerCard layer={FRAME_LAYER} isCurrent />);
    const article = getArticle(current.container);
    expect(article.getAttribute('aria-current')).toBe('true');
    expect(article.classList.contains('layer-card--current')).toBe(true);
    cleanup();

    const other = render(<LayerCard layer={FRAME_LAYER} isCurrent={false} />);
    const otherArticle = getArticle(other.container);
    expect(otherArticle.hasAttribute('aria-current')).toBe(false);
    expect(otherArticle.classList.contains('layer-card--current')).toBe(false);
  });

  it('keeps the same left padding whether or not the layer is current, so text does not shift', () => {
    const { container } = render(
      <div>
        <LayerCard layer={FRAME_LAYER} isCurrent />
        <LayerCard layer={MEMBRANE_LAYER} isCurrent={false} />
      </div>,
    );

    const [current, other] = Array.from(container.querySelectorAll('article'));
    expect(getComputedStyle(current).paddingLeft).toBe(getComputedStyle(other).paddingLeft);
  });

  it('takes its scroll-margin-top from --layer-explorer-scroll-offset, less its top padding and 1px', () => {
    const { container } = render(
      <div data-testid="offset-host">
        <LayerCard layer={FRAME_LAYER} isCurrent={false} />
      </div>,
    );
    // The sticky panel writes this property on a shared ancestor at run time.
    container.querySelector<HTMLElement>('[data-testid="offset-host"]')?.style.setProperty(
      '--layer-explorer-scroll-offset',
      '512px',
    );

    // 512px offset - 32px top padding - 1px: an anchor scroll puts the heading
    // just above the panel edge, where the current-layer rule counts it.
    expect(getComputedStyle(getArticle(container)).scrollMarginTop).toBe('479px');
  });
});
