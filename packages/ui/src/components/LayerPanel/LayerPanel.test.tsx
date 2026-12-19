/**
 * LayerPanel Unit Tests
 * =============================================================================
 *
 * PURPOSE:
 * Validates the sticky panel of the layer explorer: part summary, the
 * debounced "Now reading" announcement, the segmented progress bar, the
 * drawing box (default renderers, custom renderer, reserved size,
 * cross-fade and reduced motion), the overlaid state once the list scrolls
 * beneath, and the scroll offset written for the layer cards.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.2 New components", LayerPanel,
 * and section "3.4 Responsive layout"; specs/014-info-page/design/README.md,
 * section "Display rules from the canvas"; specs/014-info-page/
 * implementation-script.md, section "Worklist", task T12, and section
 * "Decisions already made", item 9.
 *
 * ENVIRONMENT:
 * Vitest browser mode (Playwright, Chromium). Reduced motion is emulated
 * through the Chrome DevTools Protocol.
 *
 * =============================================================================
 */

import { describe, it, expect, afterEach, vi } from 'vitest';
import { cdp, page } from 'vitest/browser';
// Loads the Playwright provider's typing of `cdp()` (the `send` method).
import type {} from '@vitest/browser-playwright';
import { render, cleanup, act } from '@testing-library/react';
import { createRef } from 'react';
import { LayerPanel } from './LayerPanel';
import type { BuildLayer, BuildPart, LayerIllustration } from '../LayerExplorer/layer-explorer.types';

/* =============================================================================
   FIXTURES
   ============================================================================= */

/** SVG drawing (wall and roof style). */
function svgDrawing(id: string): LayerIllustration {
  return { src: `/fixture/${id}.svg`, width: 539, height: 598, alt: `${id} highlighted` };
}

/** Raster drawing with a WebP width-descriptor srcSet (foundation style). */
function webpDrawing(id: string): LayerIllustration {
  return {
    src: `/fixture/${id}.webp`,
    srcSet: `/fixture/${id}.webp 640w, /fixture/${id}@2x.webp 1280w`,
    width: 640,
    height: 360,
    alt: `${id} highlighted`,
  };
}

/** Builds a layer. */
function layer(id: string, marker: string, name: string, illustration: LayerIllustration): BuildLayer {
  return { id, marker, name, whatItIs: 'what', whyItMatters: 'why', questionToAsk: 'ask', illustration };
}

const WALL_LAYERS: ReadonlyArray<BuildLayer> = [
  layer('walls-clad', '1A', 'Composite cladding', svgDrawing('clad')),
  layer('walls-render', '1B', 'Silicone render', svgDrawing('render')),
  layer('walls-batten', '2A', 'Battens', svgDrawing('batten')),
  layer('walls-mesh', '2B', 'Mesh', svgDrawing('mesh')),
  layer('walls-eps', '3', 'EPS insulation', svgDrawing('eps')),
  layer('walls-mem', '4', 'Breather membrane', svgDrawing('mem')),
  layer('walls-osb1', '5', 'OSB board', svgDrawing('osb1')),
  layer('walls-frame', '6', 'Light steel frame', svgDrawing('frame')),
];

const WALL: BuildPart = {
  id: 'wall',
  tabLabel: 'Wall',
  title: 'The walls',
  lead: 'Every wall is built in layers.',
  summary: '212mm of structure and insulation before finishes.',
  layers: WALL_LAYERS,
};

const FOUNDATION_LAYERS: ReadonlyArray<BuildLayer> = [
  layer('floor-block', '1', 'Block', webpDrawing('block')),
  layer('floor-screed', '2', 'Screed', webpDrawing('screed')),
];

const FOUNDATION: BuildPart = {
  id: 'foundation',
  tabLabel: 'Foundation',
  title: 'The foundation',
  lead: 'The floor starts in the ground.',
  summary: 'Insulated under the slab.',
  layers: FOUNDATION_LAYERS,
};

/** Renders the panel for the wall part inside a parent that receives the scroll offset. */
function renderWall(current: BuildLayer = WALL_LAYERS[0]) {
  const view = render(
    <div data-testid="explorer">
      <LayerPanel part={WALL} partIndex={1} partCount={3} currentLayer={current} />
    </div>,
  );
  return {
    ...view,
    rerenderWall: (next: BuildLayer) =>
      view.rerender(
        <div data-testid="explorer">
          <LayerPanel part={WALL} partIndex={1} partCount={3} currentLayer={next} />
        </div>,
      ),
  };
}

/** Returns the single element matching a selector, or throws. */
function one(container: HTMLElement, selector: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(selector);
  if (!element) {
    throw new Error(`Missing ${selector}`);
  }
  return element;
}

/** Text of the polite live region. */
function liveText(container: HTMLElement): string {
  return one(container, '[aria-live="polite"]').textContent ?? '';
}

/** Filled progress segments. */
function filledSegments(container: HTMLElement): number {
  return container.querySelectorAll('.layer-panel__segment--filled').length;
}

/* =============================================================================
   TESTS
   ============================================================================= */

describe('LayerPanel', () => {
  afterEach(async () => {
    vi.useRealTimers();
    window.scrollTo(0, 0);
    cleanup();
    await cdp().send('Emulation.setEmulatedMedia', { features: [] });
  });

  describe('summary', () => {
    it('shows the part label, layer count, title, lead with summary, and "Now reading" at once', () => {
      const { container, rerenderWall } = renderWall();

      expect(one(container, '.layer-panel__kicker').textContent).toBe('Part 2 of 3 · 6 layers');
      expect(one(container, 'h2').textContent).toBe('The walls');
      expect(one(container, '.layer-panel__lead').textContent).toBe(
        'Every wall is built in layers. 212mm of structure and insulation before finishes.',
      );
      expect(one(container, '.layer-panel__now').textContent).toBe('Now reading: 1A. Composite cladding');

      rerenderWall(WALL_LAYERS[4]);
      expect(one(container, '.layer-panel__now').textContent).toBe('Now reading: 3. EPS insulation');
    });

    it('forwards its ref to the sticky panel element', () => {
      const ref = createRef<HTMLDivElement>();
      render(<LayerPanel ref={ref} part={WALL} partIndex={1} partCount={3} currentLayer={WALL_LAYERS[0]} />);

      expect(ref.current?.classList.contains('layer-panel')).toBe(true);
    });

    it('passes the panel element to a callback ref, and null on unmount', () => {
      const received: Array<HTMLDivElement | null> = [];
      const { unmount } = render(
        <LayerPanel
          ref={(element: HTMLDivElement | null) => {
            received.push(element);
          }}
          part={WALL}
          partIndex={1}
          partCount={3}
          currentLayer={WALL_LAYERS[0]}
        />,
      );

      expect(received[0]?.classList.contains('layer-panel')).toBe(true);
      unmount();
      expect(received[received.length - 1]).toBeNull();
    });

    it('renders the header slot inside the panel, above the drawing', () => {
      const { container } = render(
        <LayerPanel
          part={WALL}
          partIndex={1}
          partCount={3}
          currentLayer={WALL_LAYERS[0]}
          header={<div data-testid="tabs">tabs</div>}
        />,
      );

      const header = one(container, '.layer-panel [data-testid="tabs"]');
      const figure = one(container, '.layer-panel__figure');
      expect(header.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  describe('"Now reading" announcement', () => {
    it('updates the live region only after 500ms without change, once for rapid changes', () => {
      vi.useFakeTimers();
      const { container, rerenderWall } = renderWall();
      expect(liveText(container)).toBe('Now reading: 1A. Composite cladding');

      const seen = new Set<string>();
      rerenderWall(WALL_LAYERS[2]);
      act(() => {
        vi.advanceTimersByTime(300);
      });
      seen.add(liveText(container));
      rerenderWall(WALL_LAYERS[4]);
      act(() => {
        vi.advanceTimersByTime(499);
      });
      seen.add(liveText(container));
      expect([...seen]).toEqual(['Now reading: 1A. Composite cladding']);

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(liveText(container)).toBe('Now reading: 3. EPS insulation');
    });
  });

  describe('progress', () => {
    it('has one segment per position and fills segment 1 for both 1A and 1B', () => {
      const { container, rerenderWall } = renderWall(WALL_LAYERS[0]);
      expect(container.querySelectorAll('.layer-panel__segment')).toHaveLength(6);
      expect(filledSegments(container)).toBe(1);

      rerenderWall(WALL_LAYERS[1]);
      expect(filledSegments(container)).toBe(1);
    });

    it('fills segments 1 to 5 for marker 5, and not segment 6', () => {
      const { container } = renderWall(WALL_LAYERS[6]);

      const segments = Array.from(container.querySelectorAll('.layer-panel__segment'));
      expect(segments.map((segment) => segment.classList.contains('layer-panel__segment--filled'))).toEqual([
        true,
        true,
        true,
        true,
        true,
        false,
      ]);
    });
  });

  describe('drawing', () => {
    it('renders an SVG drawing as a plain img with reserved width and height', () => {
      const { container } = renderWall();

      expect(container.querySelector('picture')).toBeNull();
      const image = one(container, '.layer-panel__figure img');
      expect(image.getAttribute('src')).toBe('/fixture/clad.svg');
      expect(image.getAttribute('width')).toBe('539');
      expect(image.getAttribute('height')).toBe('598');
      expect(image.getAttribute('alt')).toBe('clad highlighted');
    });

    it('renders a WebP drawing as a picture with AVIF and WebP sources and sizes', () => {
      const { container } = render(
        <LayerPanel part={FOUNDATION} partIndex={0} partCount={3} currentLayer={FOUNDATION_LAYERS[0]} />,
      );

      const sources = Array.from(container.querySelectorAll('picture source'));
      expect(sources.map((source) => source.getAttribute('type'))).toEqual(['image/avif', 'image/webp']);
      expect(sources[0].getAttribute('srcset')).toBe('/fixture/block.avif 640w, /fixture/block@2x.avif 1280w');
      expect(sources[1].getAttribute('srcset')).toBe('/fixture/block.webp 640w, /fixture/block@2x.webp 1280w');
      sources.forEach((source) => expect(source.getAttribute('sizes')).toBeTruthy());
      const image = one(container, 'picture img');
      expect(image.getAttribute('width')).toBe('640');
      expect(image.getAttribute('height')).toBe('360');
    });

    it('puts a srcSet without WebP candidates on a plain img, without a picture', () => {
      const pngLayer = layer('floor-png', '1', 'Png', {
        src: '/fixture/a.png',
        srcSet: '/fixture/a.png 640w, /fixture/a@2x.png 1280w',
        width: 640,
        height: 360,
        alt: 'png highlighted',
      });
      const { container } = render(
        <LayerPanel part={{ ...FOUNDATION, layers: [pngLayer] }} partIndex={0} partCount={3} currentLayer={pngLayer} />,
      );

      expect(container.querySelector('picture')).toBeNull();
      const image = one(container, '.layer-panel__figure img');
      expect(image.getAttribute('srcset')).toBe('/fixture/a.png 640w, /fixture/a@2x.png 1280w');
      expect(image.getAttribute('sizes')).toBeTruthy();
    });

    it('sizes raster drawings for phone, tablet and desktop slots', () => {
      const { container } = render(
        <LayerPanel part={FOUNDATION} partIndex={0} partCount={3} currentLayer={FOUNDATION_LAYERS[0]} />,
      );

      expect(one(container, 'picture source').getAttribute('sizes')).toContain('(max-width: 1024px)');
    });

    it('shows the current descriptor when two layers share a drawing file', () => {
      const shared = svgDrawing('shared');
      const first = layer('walls-a', '1', 'First', shared);
      const second = layer('walls-b', '2', 'Second', { ...shared, alt: 'second alt' });
      const part: BuildPart = { ...WALL, layers: [first, second] };
      const { container, rerender } = render(
        <LayerPanel part={part} partIndex={1} partCount={3} currentLayer={first} />,
      );

      rerender(<LayerPanel part={part} partIndex={1} partCount={3} currentLayer={second} />);

      expect(one(container, '.layer-panel__drawing img').getAttribute('alt')).toBe('second alt');
    });

    it('uses a custom renderIllustration instead of the default', () => {
      const renderIllustration = vi.fn((illustration: LayerIllustration) => (
        <span data-testid="custom">{illustration.alt}</span>
      ));
      const { container } = render(
        <LayerPanel
          part={WALL}
          partIndex={1}
          partCount={3}
          currentLayer={WALL_LAYERS[0]}
          renderIllustration={renderIllustration}
        />,
      );

      expect(container.querySelector('.layer-panel__figure img')).toBeNull();
      expect(one(container, '[data-testid="custom"]').textContent).toBe('clad highlighted');
      expect(renderIllustration).toHaveBeenCalledWith(WALL_LAYERS[0].illustration);
    });

    it.each([
      [1440, 400],
      [834, 400],
      [390, 250],
    ])('keeps a reserved %ipx-viewport box of %ipx while the image loads and across swaps', async (width, height) => {
      await page.viewport(width, 900);
      const { container, rerenderWall } = renderWall();
      const figure = one(container, '.layer-panel__figure');

      expect(figure.getBoundingClientRect().height).toBe(height);
      rerenderWall(WALL_LAYERS[4]);
      expect(figure.getBoundingClientRect().height).toBe(height);
    });

    it('cross-fades: the previous drawing stays for 200ms, then is removed', () => {
      vi.useFakeTimers();
      const { container, rerenderWall } = renderWall();

      rerenderWall(WALL_LAYERS[4]);
      const drawings = () => Array.from(container.querySelectorAll('.layer-panel__drawing'));
      expect(drawings()).toHaveLength(2);
      expect(drawings()[0].classList.contains('layer-panel__drawing--leaving')).toBe(true);
      expect(drawings()[0].getAttribute('aria-hidden')).toBe('true');

      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(drawings()).toHaveLength(1);
      expect(one(container, '.layer-panel__drawing img').getAttribute('src')).toBe('/fixture/eps.svg');
    });

    it('under reduced motion marks the panel and swaps drawings without a fade', async () => {
      await cdp().send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
      });
      const { container, rerenderWall } = renderWall();

      expect(one(container, '.layer-panel').classList.contains('layer-panel--reduced-motion')).toBe(true);
      rerenderWall(WALL_LAYERS[4]);
      expect(container.querySelectorAll('.layer-panel__drawing')).toHaveLength(1);
    });

    it('has no reduced-motion class without the preference', () => {
      const { container } = renderWall();

      expect(one(container, '.layer-panel').classList.contains('layer-panel--reduced-motion')).toBe(false);
    });
  });

  describe('sticky behaviour', () => {
    it('writes its sticky top plus height to --layer-explorer-scroll-offset on its parent', async () => {
      await page.viewport(1440, 900);
      const { container, getByTestId } = renderWall();
      const explorer = getByTestId('explorer');
      explorer.style.setProperty('--layer-panel-sticky-top', '64px');
      // Re-render so the offset is measured with the sticky top in place.
      window.dispatchEvent(new Event('resize'));

      const panelHeight = one(container, '.layer-panel').getBoundingClientRect().height;
      await expect
        .poll(() => explorer.style.getPropertyValue('--layer-explorer-scroll-offset'))
        .toBe(`${Math.round(64 + panelHeight)}px`);
    });

    it('removes the scroll offset from its parent on unmount', () => {
      const host = document.createElement('div');
      document.body.appendChild(host);
      const { unmount } = render(
        <LayerPanel part={WALL} partIndex={1} partCount={3} currentLayer={WALL_LAYERS[0]} />,
        { container: host },
      );
      expect(host.style.getPropertyValue('--layer-explorer-scroll-offset')).not.toBe('');

      unmount();

      expect(host.style.getPropertyValue('--layer-explorer-scroll-offset')).toBe('');
      host.remove();
    });

    it('adds the overlaid modifier once the list scrolls beneath the panel, and removes it at the top', async () => {
      await page.viewport(1440, 900);
      const { container } = render(
        <div>
          <LayerPanel part={WALL} partIndex={1} partCount={3} currentLayer={WALL_LAYERS[0]} />
          <div style={{ height: 3000 }} />
        </div>,
      );
      const panel = one(container, '.layer-panel');
      expect(panel.classList.contains('layer-panel--overlaid')).toBe(false);

      window.scrollTo(0, 300);
      await expect.poll(() => panel.classList.contains('layer-panel--overlaid')).toBe(true);

      window.scrollTo(0, 0);
      await expect.poll(() => panel.classList.contains('layer-panel--overlaid')).toBe(false);
    });
  });
});
