/**
 * LayerExplorer Unit Tests
 * =============================================================================
 *
 * PURPOSE:
 * Validates the composed layer explorer: tabs inside the sticky panel, the
 * list of the active part, tab changes (reset to layer 1, a jump to the top of
 * the panel, the hash and `onTabChange`), deep links on mount, the analytics
 * callbacks (`onLayerView` after 1s once per layer, `onReachedEnd` once per
 * part), the preload of the next drawing, the sticky offsets and the phone
 * layout order.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.2 New components", LayerExplorer,
 * section "3.4 Responsive layout", section "2. Assets" (preload) and section
 * "5. Analytics"; specs/014-info-page/implementation-script.md, section
 * "Worklist", task T13.
 *
 * ENVIRONMENT:
 * Vitest browser mode (Playwright, Chromium). Positions are real: cases set
 * the viewport and scroll the window over the explorer and a tall spacer.
 *
 * =============================================================================
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render, cleanup, act, fireEvent, screen } from '@testing-library/react';
import { LayerExplorer, type LayerExplorerProps } from './LayerExplorer';
import type { BuildLayer, BuildPart, LayerIllustration } from './layer-explorer.types';

/* =============================================================================
   FIXTURES
   ============================================================================= */

/** SVG drawing descriptor. */
function svg(id: string): LayerIllustration {
  return { src: `/fixture/${id}.svg`, width: 540, height: 600, alt: `${id} highlighted` };
}

/** Builds a layer. */
function layer(id: string, marker: string, illustration: LayerIllustration = svg(id)): BuildLayer {
  return {
    id,
    marker,
    name: `Layer ${id}`,
    whatItIs: 'What it is.',
    whyItMatters: 'Why it matters.',
    questionToAsk: 'Question to ask.',
    illustration,
  };
}

/** Builds a part. */
function part(id: string, layers: ReadonlyArray<BuildLayer>): BuildPart {
  const label = id.charAt(0).toUpperCase() + id.slice(1);
  return { id, tabLabel: label, title: `The ${id}`, lead: `${label} lead.`, summary: `${label} summary.`, layers };
}

const PARTS: ReadonlyArray<BuildPart> = [
  part('foundation', [layer('f-one', '1'), layer('f-two', '2'), layer('f-three', '3')]),
  part('wall', [layer('w-clad', '1A'), layer('w-render', '1B'), layer('w-frame', '2'), layer('w-board', '3')]),
  part('roof', [layer('r-one', '1'), layer('r-two', '2'), layer('r-three', '3')]),
];

/** Sticky offsets that differ from the CSS fallbacks (64 and 56), so the props are seen to apply. */
const STICKY_TOP = { desktop: 80, phone: 40 };

/** URL at the start of the file, restored after each case. */
const ORIGINAL_URL = window.location.href;

/**
 * Renders the explorer between two spacers, as on a page: content above it
 * (so it starts below the sticky offset) and below it (so the list can
 * scroll fully under the panel).
 */
function renderExplorer(props: Partial<LayerExplorerProps> = {}) {
  return render(
    <div>
      <div style={{ height: 600 }} />
      <LayerExplorer parts={PARTS} stickyTopOffset={STICKY_TOP} {...props} />
      <div style={{ height: 3000 }} />
    </div>,
  );
}

/** Returns an element or throws. */
function one(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) {
    throw new Error(`Missing ${selector}`);
  }
  return element;
}

/** Ids of the rendered layer cards. */
function cardIds(): string[] {
  return Array.from(document.querySelectorAll('article')).map((article) => article.id);
}

/** Id of the card marked current. */
function currentCardId(): string | undefined {
  return document.querySelector('article[aria-current="true"]')?.id;
}

/** Clicks the tab with the given label. */
function clickTab(label: string): void {
  fireEvent.click(screen.getByRole('tab', { name: label }));
}

/* =============================================================================
   TESTS
   ============================================================================= */

describe('LayerExplorer', () => {
  beforeEach(async () => {
    window.history.replaceState(window.history.state, '', window.location.pathname);
    await page.viewport(1440, 900);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    window.scrollTo(0, 0);
    cleanup();
    window.history.replaceState(window.history.state, '', ORIGINAL_URL);
  });

  describe('structure', () => {
    it('puts the tabs inside the sticky panel and lists the cards of the first part', () => {
      renderExplorer();

      expect(document.querySelector('.layer-panel [role="tablist"]')).not.toBeNull();
      expect(cardIds()).toEqual(['f-one', 'f-two', 'f-three']);
      expect(currentCardId()).toBe('f-one');
      const tabpanel = screen.getByRole('tabpanel');
      const selected = screen.getByRole('tab', { selected: true });
      expect(selected.textContent).toBe('Foundation');
      expect(tabpanel.getAttribute('aria-labelledby')).toBe(selected.id);
      expect(selected.getAttribute('aria-controls')).toBe(tabpanel.id);
    });

    it('starts on initialPartId when the hash names nothing', () => {
      renderExplorer({ initialPartId: 'wall' });

      expect(cardIds()).toEqual(['w-clad', 'w-render', 'w-frame', 'w-board']);
    });

    it.each([
      [1440, '80px'],
      [390, '40px'],
    ])('at %ipx the panel sticks at %s', async (width, top) => {
      await page.viewport(width, 900);
      renderExplorer();

      expect(getComputedStyle(one('.layer-panel')).top).toBe(top);
    });

    it('at 390px shows the part summary as the first item of the list, and hides it at 1440px', async () => {
      await page.viewport(390, 844);
      renderExplorer();

      const tabpanel = screen.getByRole('tabpanel');
      const first = tabpanel.firstElementChild;
      expect(first?.classList.contains('layer-explorer__intro')).toBe(true);
      expect(first?.textContent).toContain('Foundation lead. Foundation summary.');
      expect(first ? getComputedStyle(first).display : 'none').not.toBe('none');
      const introBottom = first?.getBoundingClientRect().bottom ?? Infinity;
      expect(introBottom).toBeLessThanOrEqual(one('#f-one').getBoundingClientRect().top);

      await page.viewport(1440, 900);
      expect(first ? getComputedStyle(first).display : '').toBe('none');
    });
  });

  describe('tab change', () => {
    it('swaps the list, makes layer 1 current, writes the hash and calls onTabChange once', async () => {
      const onTabChange = vi.fn<(partId: string) => void>();
      renderExplorer({ onTabChange });
      const lastCard = one('#f-three');
      window.scrollTo(0, lastCard.getBoundingClientRect().bottom + window.scrollY - (window.innerHeight - 10));
      await expect.poll(currentCardId).toBe('f-three');

      clickTab('Roof');

      expect(cardIds()).toEqual(['r-one', 'r-two', 'r-three']);
      expect(currentCardId()).toBe('r-one');
      expect(one('.layer-panel__now').textContent).toBe('Now reading: 1. Layer r-one');
      expect(window.location.hash).toBe('#roof');
      expect(onTabChange).toHaveBeenCalledTimes(1);
      expect(onTabChange).toHaveBeenCalledWith('roof');

      clickTab('Roof');
      expect(onTabChange).toHaveBeenCalledTimes(1);
    });

    it('jumps, without smooth scrolling, to the top of the panel when changing tab inside the list', () => {
      renderExplorer();
      const explorer = one('.layer-explorer');
      window.scrollTo(0, explorer.getBoundingClientRect().top + window.scrollY + 400);
      const scrollTo = vi.spyOn(window, 'scrollTo');

      clickTab('Wall');

      expect(explorer.getBoundingClientRect().top).toBe(STICKY_TOP.desktop);
      expect(getComputedStyle(one('.layer-panel')).top).toBe(`${STICKY_TOP.desktop}px`);
      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'instant' }));
    });

    it('does not scroll when the explorer is still below the sticky offset', () => {
      renderExplorer();
      const scrollTo = vi.spyOn(window, 'scrollTo');

      clickTab('Wall');

      expect(scrollTo).not.toHaveBeenCalled();
    });
  });

  describe('deep links', () => {
    it('opens Roof for #roof on mount', () => {
      window.history.replaceState(window.history.state, '', '#roof');

      renderExplorer();

      expect(cardIds()).toEqual(['r-one', 'r-two', 'r-three']);
      expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Roof');
    });

    it.each([
      [1440, 900],
      [390, 844],
    ])('at %ix%i a layer hash opens its part and makes that middle layer current', async (width, height) => {
      await page.viewport(width, height);
      const onLayerView = vi.fn<(event: { partId: string; layerId: string }) => void>();
      window.history.replaceState(window.history.state, '', '#w-frame');
      const scrollTo = vi.spyOn(window, 'scrollTo');

      renderExplorer({ onLayerView });

      expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'instant' }));

      expect(cardIds()).toContain('w-frame');
      await expect.poll(currentCardId).toBe('w-frame');
      expect(one('.layer-panel__now').textContent).toBe('Now reading: 2. Layer w-frame');
      // The card is visible just below the panel, not hidden under it.
      const cardTop = one('#w-frame').getBoundingClientRect().top;
      const panelBottom = one('.layer-panel').getBoundingClientRect().bottom;
      expect(cardTop).toBeLessThan(panelBottom);
      expect(one('#w-frame h3').getBoundingClientRect().bottom).toBeGreaterThan(panelBottom);
      await expect.poll(() => onLayerView.mock.calls.map(([event]) => event.layerId), { timeout: 3000 }).toContain(
        'w-frame',
      );
      expect(onLayerView.mock.calls.map(([event]) => event.layerId)).not.toContain('w-clad');
    });
  });

  it('makes a card current when a native anchor scroll brings it in, through its scroll margin', async () => {
    renderExplorer();
    await expect.poll(currentCardId).toBe('f-one');

    // A plain in-page link or the browser's fragment scroll aligns the card by
    // its scroll-margin-top, without the explorer's own deep-link handling.
    one('#f-two').scrollIntoView({ block: 'start' });

    await expect.poll(currentCardId).toBe('f-two');
  });

  describe('analytics callbacks', () => {
    it('calls onLayerView with the part and layer after 1000ms, once per layer', () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      const onLayerView = vi.fn<(event: { partId: string; layerId: string }) => void>();
      renderExplorer({ onLayerView });

      act(() => {
        vi.advanceTimersByTime(999);
      });
      expect(onLayerView).not.toHaveBeenCalled();
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(onLayerView).toHaveBeenCalledTimes(1);
      expect(onLayerView).toHaveBeenCalledWith({ partId: 'foundation', layerId: 'f-one' });

      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(onLayerView).toHaveBeenCalledTimes(1);
    });

    it('calls onReachedEnd once per part when its last layer becomes current', async () => {
      const onReachedEnd = vi.fn<(partId: string) => void>();
      renderExplorer({ onReachedEnd });

      /** Scrolls until the last card's bottom sits 10px above the viewport bottom. */
      const scrollToEnd = (id: string) => {
        const card = one(`#${id}`);
        window.scrollTo(0, card.getBoundingClientRect().bottom + window.scrollY - (window.innerHeight - 10));
      };

      scrollToEnd('f-three');
      await expect.poll(currentCardId).toBe('f-three');
      expect(onReachedEnd).toHaveBeenCalledTimes(1);
      expect(onReachedEnd).toHaveBeenCalledWith('foundation');

      window.scrollTo(0, 0);
      await expect.poll(currentCardId).toBe('f-one');
      scrollToEnd('f-three');
      await expect.poll(currentCardId).toBe('f-three');
      expect(onReachedEnd).toHaveBeenCalledTimes(1);

      clickTab('Roof');
      scrollToEnd('r-three');
      await expect.poll(currentCardId).toBe('r-three');
      expect(onReachedEnd).toHaveBeenCalledTimes(2);
      expect(onReachedEnd).toHaveBeenLastCalledWith('roof');
    });
  });

  describe('preload', () => {
    it('preloads the next SVG drawing, and follows the tab', () => {
      renderExplorer();

      expect(one('link[rel="preload"][as="image"]').getAttribute('href')).toBe('/fixture/f-two.svg');

      clickTab('Roof');
      expect(one('link[rel="preload"][as="image"]').getAttribute('href')).toBe('/fixture/r-two.svg');
    });

    it('preloads the AVIF candidates of the next raster drawing', () => {
      const raster: LayerIllustration = {
        src: '/fixture/next.webp',
        srcSet: '/fixture/next.webp 640w, /fixture/next@2x.webp 1280w',
        width: 640,
        height: 360,
        alt: 'next highlighted',
      };
      const parts: ReadonlyArray<BuildPart> = [part('foundation', [layer('a', '1'), layer('b', '2', raster)])];
      render(<LayerExplorer parts={parts} stickyTopOffset={STICKY_TOP} />);

      const link = one('link[rel="preload"][as="image"]');
      expect(link.getAttribute('type')).toBe('image/avif');
      expect(link.getAttribute('imagesrcset')).toBe('/fixture/next.avif 640w, /fixture/next@2x.avif 1280w');
      expect(link.getAttribute('imagesizes')).toBeTruthy();
    });

    it('preloads nothing on the last layer', async () => {
      renderExplorer();
      const card = one('#f-three');
      window.scrollTo(0, card.getBoundingClientRect().bottom + window.scrollY - (window.innerHeight - 10));

      await expect.poll(currentCardId).toBe('f-three');
      expect(document.querySelector('link[rel="preload"][as="image"]')).toBeNull();
    });
  });
});

/* =============================================================================
   TESTS -- PAGE SCROLLED INSIDE A CONTAINER
   =============================================================================
   The site sets `overflow: hidden` on `html` and `body` and scrolls the page
   inside a full-height container (`div.theme-template`), so the window never
   scrolls. The fixture reproduces that layout; tab changes and layer deep
   links must move the container (specs/014-info-page/T23-responsive-a11y/
   change-log.md, section "Open for the owner").
   ============================================================================= */

/** Renders the explorer inside a fixed, full-viewport scroll container, as on the site. */
function renderExplorerInContainer(props: Partial<LayerExplorerProps> = {}): HTMLElement {
  render(
    <div data-testid="page-scroller" style={{ position: 'fixed', inset: 0, overflowY: 'auto' }}>
      <div style={{ height: 600 }} />
      <LayerExplorer parts={PARTS} stickyTopOffset={STICKY_TOP} {...props} />
      <div style={{ height: 3000 }} />
    </div>,
  );
  return screen.getByTestId('page-scroller');
}

describe('LayerExplorer inside a scroll container', () => {
  beforeEach(async () => {
    window.history.replaceState(window.history.state, '', window.location.pathname);
    await page.viewport(1440, 900);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
    window.history.replaceState(window.history.state, '', ORIGINAL_URL);
  });

  it('moves the container, not the window, to the top of the panel when changing tab inside the list', async () => {
    const scroller = renderExplorerInContainer();
    const explorer = one('.layer-explorer');
    scroller.scrollTop = explorer.getBoundingClientRect().top + 400;
    const windowScrollTo = vi.spyOn(window, 'scrollTo');

    clickTab('Wall');

    expect(explorer.getBoundingClientRect().top).toBe(STICKY_TOP.desktop);
    expect(windowScrollTo).not.toHaveBeenCalled();
    await expect.poll(currentCardId).toBe('w-clad');
  });

  it('scrolls a layer deep link into the reading position inside the container', async () => {
    window.history.replaceState(window.history.state, '', '#w-frame');
    const scroller = renderExplorerInContainer();

    expect(scroller.scrollTop).toBeGreaterThan(0);
    await expect.poll(currentCardId).toBe('w-frame');
    const panelBottom = one('.layer-panel').getBoundingClientRect().bottom;
    expect(one('#w-frame').getBoundingClientRect().top).toBeLessThan(panelBottom);
    expect(one('#w-frame h3').getBoundingClientRect().bottom).toBeGreaterThan(panelBottom);
  });

  it('follows a jump of the container to the end of the list', async () => {
    const scroller = renderExplorerInContainer();
    await expect.poll(currentCardId).toBe('f-one');
    const lastCard = one('#f-three');

    scroller.scrollTop += lastCard.getBoundingClientRect().bottom - (window.innerHeight - 10);

    await expect.poll(currentCardId).toBe('f-three');
  });
});
