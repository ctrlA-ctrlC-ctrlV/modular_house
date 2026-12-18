/**
 * useCurrentLayer Unit Tests
 * =============================================================================
 *
 * PURPOSE:
 * Validates which layer the explorer treats as the one being read: the last
 * layer whose heading has passed the bottom edge of the sticky panel, the
 * last layer at the end of the list, and the first layer when nothing has
 * passed. Also checks the observer life cycle (root margin from the panel,
 * reset and disconnect on new ids, disconnect on unmount).
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.3 New hooks", useCurrentLayer;
 * specs/014-info-page/implementation-script.md, section "Worklist", task T11.
 *
 * ENVIRONMENT:
 * Vitest browser mode (Playwright, Chromium). Most cases inject a fake
 * observer through `createObserver` and drive its entries; one case uses the
 * real IntersectionObserver with a scrolled fixture.
 *
 * =============================================================================
 */

import { describe, it, expect, afterEach, vi, type Mock } from 'vitest';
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

/** Top of the observed area (bottom edge of the panel) used by fake entries. */
const EDGE_TOP = 100;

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
  /** Height of each layer card in pixels. */
  cardHeight?: number;
}

/** Renders a panel and one card per id, and prints the hook result. */
function Harness({ ids, createObserver, panelStyle, cardHeight = 40 }: HarnessProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const { currentLayerId, index } = useCurrentLayer({ layerIds: ids, panelRef, createObserver });
  return (
    <div>
      <div ref={panelRef} style={panelStyle} data-testid="panel">
        <output data-testid="current">{`${currentLayerId ?? 'none'}:${index}`}</output>
      </div>
      {ids.map((id) => (
        <article key={id} id={id} style={{ height: cardHeight }}>
          <h3>{id}</h3>
        </article>
      ))}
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

/** Builds an entry whose target top is `top` (viewport pixels). */
function entryAt(
  target: Element,
  top: number,
  { height = 30, ratio = top >= EDGE_TOP ? 1 : 0 }: { height?: number; ratio?: number } = {},
): LayerObserverEntry {
  return {
    target,
    isIntersecting: ratio > 0,
    intersectionRatio: ratio,
    boundingClientRect: new DOMRect(0, top, 300, height),
    rootBounds: new DOMRect(0, EDGE_TOP, 800, 500),
  };
}

/** Delivers entries to the latest fake observer. */
function deliver(records: FakeObserverRecord[], entries: ReadonlyArray<LayerObserverEntry>): void {
  const latest = records[records.length - 1];
  act(() => {
    latest.callback(entries);
  });
}

/* =============================================================================
   TESTS: FAKE OBSERVER
   ============================================================================= */

describe('useCurrentLayer with a fake observer', () => {
  afterEach(() => {
    cleanup();
  });

  it('makes the first layer current when no heading has passed the edge', () => {
    const { factory, records } = createFakeFactory();
    render(<Harness ids={IDS} createObserver={factory} />);

    expect(currentText()).toBe('l1:0');
    deliver(records, [entryAt(heading('l1'), 150), entryAt(heading('l2'), 300)]);
    expect(currentText()).toBe('l1:0');
  });

  it('makes the last layer whose heading has passed the edge current, and follows scrolling back', () => {
    const { factory, records } = createFakeFactory();
    render(<Harness ids={IDS} createObserver={factory} />);

    deliver(records, [entryAt(heading('l1'), 20), entryAt(heading('l2'), 60), entryAt(heading('l3'), 200)]);
    expect(currentText()).toBe('l2:1');

    deliver(records, [entryAt(heading('l3'), 90)]);
    expect(currentText()).toBe('l3:2');

    deliver(records, [entryAt(heading('l3'), 130), entryAt(heading('l2'), 105)]);
    expect(currentText()).toBe('l1:0');
  });

  it('makes the last layer current at the end of the list', () => {
    const { factory, records } = createFakeFactory();
    render(<Harness ids={IDS} createObserver={factory} />);

    deliver(records, [entryAt(heading('l1'), 20), entryAt(heading('l2'), 60)]);
    expect(currentText()).toBe('l2:1');

    // The last card is entirely inside the observed area.
    deliver(records, [entryAt(card('l4'), 400, { height: 120, ratio: 1 })]);
    expect(currentText()).toBe('l4:3');

    // Scrolling up until the last card is cut off again ends the rule.
    deliver(records, [entryAt(card('l4'), 560, { height: 120, ratio: 0.3 })]);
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
    deliver(records, [entryAt(heading('l1'), 20), entryAt(heading('l2'), 60)]);
    expect(currentText()).toBe('l2:1');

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

  it('disconnects on unmount', () => {
    const { factory, records } = createFakeFactory();
    const { unmount } = render(<Harness ids={IDS} createObserver={factory} />);

    unmount();

    expect(records[0].disconnect).toHaveBeenCalledTimes(1);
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

  it('follows a scrolled list in Chromium', async () => {
    await page.viewport(800, 600);
    const ids = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'];
    render(
      <div>
        <Harness ids={ids} panelStyle={{ position: 'sticky', top: 0, height: 100, background: '#fff' }} cardHeight={300} />
        <div style={{ height: 2000 }} />
      </div>,
    );

    await expect.poll(currentText).toBe('a1:0');

    // Scroll until the third heading sits 50px from the top: above the
    // panel edge (100px), while the fourth heading is still below it.
    const thirdTop = heading('a3').getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, thirdTop - 50);

    await expect.poll(currentText).toBe('a3:2');
  });
});
