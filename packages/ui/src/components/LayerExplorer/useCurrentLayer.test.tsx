/**
 * useCurrentLayer Unit Tests
 * =============================================================================
 *
 * PURPOSE:
 * Validates which layer the explorer treats as the one being read: the last
 * layer whose heading has passed the bottom edge of the sticky panel, the
 * last layer at the end of the list, and the first layer when nothing has
 * passed. Positions are measured live on every trigger, so a jump (Home,
 * End, anchor link) gives the right layer even when no heading crossed the
 * edge. Also checks the observer life cycle (root margin from the panel,
 * reset and disconnect on new ids, disconnect on unmount).
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.3 New hooks", useCurrentLayer;
 * specs/014-info-page/implementation-script.md, section "Worklist", task T11.
 *
 * ENVIRONMENT:
 * Vitest browser mode (Playwright, Chromium) at 800x600. Positions are real:
 * each case scrolls the window over a fixture with a 100px sticky panel and
 * 300px cards. Most cases inject a fake observer through `createObserver` and
 * deliver its entries as measurement triggers; one case uses the real
 * IntersectionObserver.
 *
 * =============================================================================
 */

import { describe, it, expect, beforeEach, afterEach, vi, type Mock } from 'vitest';
import { page } from 'vitest/browser';
import { render, cleanup, act, screen } from '@testing-library/react';
import { useRef, type CSSProperties } from 'react';
import {
  useCurrentLayer,
  type CreateLayerObserver,
  type LayerObserverCallback,
  type LayerObserverEntry,
  type LayerObserverOptions,
} from './useCurrentLayer';

/* =============================================================================
   FIXTURES
   ============================================================================= */

const IDS: ReadonlyArray<string> = ['l1', 'l2', 'l3', 'l4'];

/** Panel height; with a sticky top of 0 it is also the reading edge. */
const EDGE = 100;

/** Card height, so the 500px area below the panel holds one whole card. */
const CARD_HEIGHT = 300;

/** Records one fake observer created by the hook. */
interface FakeObserverRecord {
  callback: LayerObserverCallback;
  options: LayerObserverOptions;
  targets: Element[];
  disconnect: Mock<() => void>;
}

/** Creates a factory that records every observer it creates. */
function createFakeFactory(): { factory: CreateLayerObserver; records: FakeObserverRecord[] } {
  const records: FakeObserverRecord[] = [];
  const factory: CreateLayerObserver = (callback, options) => {
    const record: FakeObserverRecord = { callback, options, targets: [], disconnect: vi.fn<() => void>() };
    records.push(record);
    return {
      observe: (target: Element) => {
        record.targets.push(target);
      },
      disconnect: record.disconnect,
    };
  };
  return { factory, records };
}

/** Props of the test harness. */
interface HarnessProps {
  ids: ReadonlyArray<string>;
  createObserver?: CreateLayerObserver;
  /** Inline style of the panel element. */
  panelStyle?: CSSProperties;
}

/** Sticky panel used by most cases: top 0, 100px high. */
const PANEL_STYLE: CSSProperties = { position: 'sticky', top: 0, height: EDGE, background: '#fff' };

/** Renders a panel, one card per id and a tall spacer, and prints the hook result. */
function Harness({ ids, createObserver, panelStyle = PANEL_STYLE }: HarnessProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const { currentLayerId, index } = useCurrentLayer({ layerIds: ids, panelRef, createObserver });
  return (
    <div>
      <div ref={panelRef} style={panelStyle}>
        <output data-testid="current">{`${currentLayerId ?? 'none'}:${index}`}</output>
      </div>
      {ids.map((id) => (
        <article key={id} id={id} style={{ height: CARD_HEIGHT, margin: 0 }}>
          <h3 style={{ margin: 0, lineHeight: '30px' }}>{id}</h3>
        </article>
      ))}
      <div style={{ height: 2000 }} />
    </div>
  );
}

/** Text printed by the harness. */
function currentText(): string {
  return screen.getByTestId('current').textContent ?? '';
}

/** Returns the heading of a card. */
function heading(id: string): Element {
  const element = document.querySelector(`#${id} h3`);
  if (!element) {
    throw new Error(`No heading for ${id}`);
  }
  return element;
}

/** Returns a card. */
function card(id: string): Element {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`No card ${id}`);
  }
  return element;
}

/** Scrolls the window so that `element`'s top sits `y` pixels below the viewport top. */
function scrollElementTo(element: Element, y: number): void {
  window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - y);
}

/** Builds an entry for `target` from its live position. */
function liveEntry(target: Element): LayerObserverEntry {
  const rect = target.getBoundingClientRect();
  return {
    target,
    isIntersecting: rect.bottom > EDGE && rect.top < window.innerHeight,
    intersectionRatio: 0,
    boundingClientRect: rect,
    rootBounds: new DOMRect(0, EDGE, window.innerWidth, window.innerHeight - EDGE),
  };
}

/** Delivers one entry to the latest fake observer, as a measurement trigger. */
function trigger(records: FakeObserverRecord[], target: Element): void {
  const latest = records[records.length - 1];
  act(() => {
    latest.callback([liveEntry(target)]);
  });
}

/** Resolves after two animation frames, by which time a new observer has reported. */
function nextFrames(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

/* =============================================================================
   TESTS: FAKE OBSERVER
   ============================================================================= */

describe('useCurrentLayer with a fake observer', () => {
  beforeEach(async () => {
    await page.viewport(800, 600);
  });

  afterEach(() => {
    window.scrollTo(0, 0);
    cleanup();
  });

  it('makes the first layer current when no heading has passed the edge', () => {
    const { factory, records } = createFakeFactory();
    render(<Harness ids={IDS} createObserver={factory} />);

    expect(currentText()).toBe('l1:0');
    trigger(records, heading('l1'));
    expect(currentText()).toBe('l1:0');
  });

  it('makes the last layer whose heading has passed the edge current, and follows scrolling back', () => {
    const { factory, records } = createFakeFactory();
    render(<Harness ids={IDS} createObserver={factory} />);

    scrollElementTo(heading('l2'), 60);
    trigger(records, heading('l2'));
    expect(currentText()).toBe('l2:1');

    scrollElementTo(heading('l3'), 90);
    trigger(records, heading('l3'));
    expect(currentText()).toBe('l3:2');

    scrollElementTo(heading('l2'), 150);
    trigger(records, heading('l2'));
    expect(currentText()).toBe('l1:0');
  });

  it('does not count a heading exactly at the edge as passed', () => {
    const { factory, records } = createFakeFactory();
    render(<Harness ids={IDS} createObserver={factory} />);

    scrollElementTo(heading('l2'), EDGE);
    trigger(records, heading('l2'));
    expect(currentText()).toBe('l1:0');

    scrollElementTo(heading('l2'), EDGE - 1);
    trigger(records, heading('l2'));
    expect(currentText()).toBe('l2:1');
  });

  it('measures every heading on each trigger, so a jump needs no crossing entry', () => {
    const { factory, records } = createFakeFactory();
    render(<Harness ids={IDS} createObserver={factory} />);

    // Jump down: only the first heading is reported, but the third has passed.
    scrollElementTo(heading('l3'), 50);
    trigger(records, heading('l1'));
    expect(currentText()).toBe('l3:2');

    // Jump back to the top: again a single, unrelated entry.
    window.scrollTo(0, 0);
    trigger(records, heading('l4'));
    expect(currentText()).toBe('l1:0');
  });

  it('re-measures on scroll even when the observer reports nothing', async () => {
    const { factory } = createFakeFactory();
    render(<Harness ids={IDS} createObserver={factory} />);

    scrollElementTo(heading('l3'), 50);
    await expect.poll(currentText).toBe('l3:2');

    window.scrollTo(0, 0);
    await expect.poll(currentText).toBe('l1:0');
  });

  it('makes the last layer current at the end of the list', () => {
    const { factory, records } = createFakeFactory();
    render(<Harness ids={IDS} createObserver={factory} />);

    // The last card (300px) lies entirely between the edge and the viewport
    // bottom; its heading has not reached the edge.
    scrollElementTo(card('l4'), 250);
    trigger(records, card('l4'));
    expect(currentText()).toBe('l4:3');

    // Cut off at the bottom again: the last passed heading decides.
    scrollElementTo(card('l4'), 400);
    trigger(records, card('l4'));
    expect(currentText()).toBe('l2:1');
  });

  it('observes every heading and the last card, with the panel bottom as the top root margin', () => {
    const { factory, records } = createFakeFactory();
    render(
      <Harness ids={IDS} createObserver={factory} panelStyle={{ position: 'sticky', top: 64, height: 300 }} />,
    );

    expect(records).toHaveLength(1);
    expect(records[0].options.rootMargin).toBe('-364px 0px 0px 0px');
    expect(records[0].targets).toEqual([heading('l1'), heading('l2'), heading('l3'), heading('l4'), card('l4')]);
  });

  it('resets to the first layer and re-observes when layerIds change', () => {
    const { factory, records } = createFakeFactory();
    const { rerender } = render(<Harness ids={IDS} createObserver={factory} />);
    scrollElementTo(heading('l2'), 60);
    trigger(records, heading('l2'));
    expect(currentText()).toBe('l2:1');
    window.scrollTo(0, 0);

    const nextIds = ['r1', 'r2'];
    rerender(<Harness ids={nextIds} createObserver={factory} />);

    expect(currentText()).toBe('r1:0');
    expect(records[0].disconnect).toHaveBeenCalledTimes(1);
    expect(records).toHaveLength(2);
    expect(records[1].targets).toEqual([heading('r1'), heading('r2'), card('r2')]);
  });

  it('keeps the observer when a new array holds the same ids', () => {
    const { factory, records } = createFakeFactory();
    const { rerender } = render(<Harness ids={[...IDS]} createObserver={factory} />);

    rerender(<Harness ids={[...IDS]} createObserver={factory} />);

    expect(records).toHaveLength(1);
    expect(records[0].disconnect).not.toHaveBeenCalled();
  });

  it('follows a panel that changes height after mount, on resize without scrolling', async () => {
    const { factory, records } = createFakeFactory();
    const { rerender } = render(<Harness ids={IDS} createObserver={factory} />);
    scrollElementTo(heading('l2'), 150);
    trigger(records, heading('l2'));
    expect(currentText()).toBe('l1:0');

    // Same ids, taller panel: the observer is kept, the edge moves to 200px.
    rerender(<Harness ids={IDS} createObserver={factory} panelStyle={{ ...PANEL_STYLE, height: 200 }} />);
    expect(records).toHaveLength(1);
    window.dispatchEvent(new Event('resize'));

    await expect.poll(currentText).toBe('l2:1');
  });

  it('on unmount disconnects, removes its own listeners and cancels a pending frame', () => {
    const { factory, records } = createFakeFactory();
    const addListener = vi.spyOn(window, 'addEventListener');
    const removeListener = vi.spyOn(window, 'removeEventListener');
    const requestFrame = vi.spyOn(window, 'requestAnimationFrame');
    const cancelFrame = vi.spyOn(window, 'cancelAnimationFrame');
    const { unmount } = render(<Harness ids={IDS} createObserver={factory} />);
    const added = addListener.mock.calls.filter(([type]) => type === 'scroll' || type === 'resize');

    // Schedule a measurement frame, then unmount before it runs.
    window.dispatchEvent(new Event('scroll'));
    const pendingFrame = requestFrame.mock.results[requestFrame.mock.results.length - 1]?.value;
    unmount();

    expect(records[0].disconnect).toHaveBeenCalledTimes(1);
    expect(added.map(([type]) => type).sort()).toEqual(['resize', 'scroll']);
    added.forEach(([type, listener]) => {
      expect(removeListener).toHaveBeenCalledWith(type, listener);
    });
    expect(cancelFrame).toHaveBeenCalledWith(pendingFrame);
    vi.restoreAllMocks();
  });

  it('reports no current layer for an empty list', () => {
    const { factory } = createFakeFactory();
    render(<Harness ids={[]} createObserver={factory} />);

    expect(currentText()).toBe('none:-1');
  });
});

/* =============================================================================
   TESTS: REAL OBSERVER
   ============================================================================= */

describe('useCurrentLayer with the real IntersectionObserver', () => {
  afterEach(() => {
    window.scrollTo(0, 0);
    cleanup();
  });

  it('follows jumps down and back up in Chromium after the first reports', async () => {
    await page.viewport(800, 600);
    render(<Harness ids={['a1', 'a2', 'a3', 'a4', 'a5', 'a6']} />);

    await expect.poll(currentText).toBe('a1:0');
    await nextFrames();

    // Jump so the third heading sits 50px from the top, above the 100px edge.
    scrollElementTo(heading('a3'), 50);
    await expect.poll(currentText).toBe('a3:2');

    // Step further, then jump back to the top.
    scrollElementTo(heading('a5'), 50);
    await expect.poll(currentText).toBe('a5:4');
    window.scrollTo(0, 0);
    await expect.poll(currentText).toBe('a1:0');
  });
});
