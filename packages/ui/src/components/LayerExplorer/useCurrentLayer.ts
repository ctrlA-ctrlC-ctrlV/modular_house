/**
 * useCurrentLayer Hook
 * =============================================================================
 *
 * PURPOSE:
 * Determines which layer of the explorer list the reader is on, so the sticky
 * panel can highlight its drawing and the progress bar can advance.
 *
 * RULES:
 * - The reading edge is the bottom of the sticky panel once it is stuck: its
 *   computed `top` plus its height, measured afresh on every measurement, so
 *   a panel that changes height (breakpoints, wrapping text) is followed.
 * - The current layer is the last one whose heading top is above that edge
 *   (strictly: a heading exactly at the edge has not passed).
 * - At the end of the list, when the last card lies entirely between the
 *   edge and the viewport bottom, the last layer is current even if its
 *   heading has not reached the edge (the page may not scroll far enough for
 *   it to do so). When cards are shorter than about half the area below the
 *   panel, this rule can move from layer n-2 straight to layer n, so layer
 *   n-1 may never become current (and never fires a dwell event).
 * - When nothing has passed, the first layer is current.
 *
 * ARCHITECTURE:
 * - Observer entries and scroll events are only triggers. Each trigger
 *   measures every heading and the last card with getBoundingClientRect, so
 *   a jump (Home, End, scrollbar drag, anchor link) that moves headings
 *   across the edge without any of them producing an entry still gives the
 *   right layer.
 * - One observer per list watches every layer heading (the first `h1` to
 *   `h6` inside the element whose id is the layer id, or the element itself)
 *   plus the last card. Its root margin cuts the panel area off the top of
 *   the viewport, so it also reports layout changes that happen without
 *   scrolling.
 * - Passive window scroll and resize listeners measure at most once per
 *   animation frame; resize covers a panel or list that changes size without
 *   any scrolling.
 * - Scroll events are taken from the window and, when the page scrolls
 *   inside a container (findScrollContainer, resolved from the panel when
 *   the ids change; an overflowing ancestor first, else the nearest one
 *   styled to scroll), from that container too: element scroll events do
 *   not reach the window.
 * - The state stores the ids it belongs to, so a new list reads as layer 1
 *   from its first render, before the first measurement.
 * - The observer, the listeners and a pending frame are removed on unmount
 *   and when the ids change; a new array with the same ids keeps them.
 *
 * EXTENSION POINTS:
 * - `createObserver` replaces IntersectionObserver, for tests or another
 *   trigger source.
 *
 * LIMITATIONS:
 * - Measurement uses the window viewport, which is also the visible area of
 *   a full-height page scroll container. A list inside a smaller scrolling
 *   box would need that box as the measurement frame.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.3 New hooks", useCurrentLayer;
 * specs/014-info-page/implementation-script.md, section "Worklist", task T11.
 *
 * =============================================================================
 */

import { useEffect, useRef, useState, type RefObject } from 'react';
import { findScrollContainer } from './scroll-container';

/* =============================================================================
   SECTION 1: TYPE DEFINITIONS
   ============================================================================= */

/**
 * Fields of an IntersectionObserver entry that an observer passes to the
 * callback. The hook treats every entry only as a trigger to measure; the
 * type keeps the factory compatible with IntersectionObserver and with test
 * doubles.
 */
export type LayerObserverEntry = Pick<
  IntersectionObserverEntry,
  'target' | 'isIntersecting' | 'intersectionRatio' | 'boundingClientRect' | 'rootBounds'
>;

/** Receives a batch of observer entries. */
export type LayerObserverCallback = (entries: ReadonlyArray<LayerObserverEntry>) => void;

/** Part of the IntersectionObserver interface that the hook uses. */
export interface LayerObserver {
  /** Starts observing an element. */
  observe: (target: Element) => void;
  /** Stops observing all elements. */
  disconnect: () => void;
}

/** Observer options the hook passes; a subset of IntersectionObserverInit. */
export interface LayerObserverOptions {
  /** Root margin; the top value cuts the panel area off the viewport. */
  rootMargin: string;
  /** Intersection ratios that produce entries. */
  threshold: number[];
}

/** Creates an observer; the default wraps IntersectionObserver. */
export type CreateLayerObserver = (callback: LayerObserverCallback, options: LayerObserverOptions) => LayerObserver;

/** Options of useCurrentLayer. */
export interface UseCurrentLayerOptions {
  /** Layer ids in list order; each is the DOM id of the layer's card. */
  layerIds: ReadonlyArray<string>;
  /** The sticky panel whose bottom edge is the reading edge. */
  panelRef: RefObject<HTMLElement | null>;
  /**
   * Observer factory.
   * @default createIntersectionObserver
   */
  createObserver?: CreateLayerObserver;
}

/** Result of useCurrentLayer. */
export interface UseCurrentLayerResult {
  /** Id of the current layer, or null for an empty list. */
  currentLayerId: string | null;
  /** Zero-based index of the current layer, or -1 for an empty list. */
  index: number;
}

/* =============================================================================
   SECTION 2: HELPERS
   ============================================================================= */

/** Observer that does nothing, used where IntersectionObserver is missing. */
const INERT_OBSERVER: LayerObserver = {
  observe: () => undefined,
  disconnect: () => undefined,
};

/**
 * Default observer factory: a real IntersectionObserver, or an inert observer
 * when the API is unavailable (server rendering, old browsers).
 */
export const createIntersectionObserver: CreateLayerObserver = (callback, options) => {
  if (typeof IntersectionObserver === 'undefined') {
    return INERT_OBSERVER;
  }
  return new IntersectionObserver((entries: IntersectionObserverEntry[]) => callback(entries), options);
};

/** Thresholds: crossings of the edge (0) and full visibility of the last card (1); both only trigger a measurement. */
const THRESHOLDS: ReadonlyArray<number> = [0, 1];

/** Selector of the heading inside a layer card. */
const HEADING_SELECTOR = 'h1, h2, h3, h4, h5, h6';

/**
 * Returns the element whose position decides whether a layer has been
 * reached: the first heading inside the layer's card, or the card itself.
 * Shared with LayerExplorer, which scrolls deep-linked layers by the same
 * element.
 *
 * @param card - Element whose id is the layer id.
 */
export function findLayerHeading(card: Element): Element {
  return card.querySelector(HEADING_SELECTOR) ?? card;
}

/**
 * Returns the distance in pixels from the top of the viewport to the bottom
 * of the stuck panel: its computed `top` (0 when not positioned) plus its
 * height. Shared with LayerPanel, which publishes the same value as the
 * cards' scroll offset.
 */
export function measurePanelEdge(panel: HTMLElement | null): number {
  if (!panel) {
    return 0;
  }
  const stickyTop = Number.parseFloat(getComputedStyle(panel).top);
  return (Number.isFinite(stickyTop) ? stickyTop : 0) + panel.getBoundingClientRect().height;
}

/* =============================================================================
   SECTION 3: HOOK
   ============================================================================= */

/** Index state tagged with the ids it was computed for. */
interface IndexState {
  key: string;
  index: number;
}

/**
 * Tracks the layer being read.
 *
 * @param options - Layer ids, panel ref and optional observer factory.
 * @returns The current layer id and its index.
 */
export function useCurrentLayer({
  layerIds,
  panelRef,
  createObserver = createIntersectionObserver,
}: UseCurrentLayerOptions): UseCurrentLayerResult {
  /** Stable identity of the id list; a new array with the same ids keeps it. */
  const key = layerIds.join('\n');
  const [state, setState] = useState<IndexState>({ key, index: 0 });

  /** Latest factory, so an inline factory does not recreate the observer. */
  const createObserverRef = useRef(createObserver);
  useEffect(() => {
    createObserverRef.current = createObserver;
  });

  useEffect(() => {
    const count = layerIds.length;
    if (count === 0) {
      return undefined;
    }

    /** Heading of each layer, in list order; null when its card is missing. */
    const headings: ReadonlyArray<Element | null> = layerIds.map((id: string) => {
      const card = document.getElementById(id);
      return card ? findLayerHeading(card) : null;
    });
    const lastCard = document.getElementById(layerIds[count - 1]);

    /** Measures every heading and the last card and stores the resulting index. */
    const measure = (): void => {
      const edge = measurePanelEdge(panelRef.current);
      let next = 0;
      headings.forEach((heading: Element | null, index: number) => {
        if (heading && heading.getBoundingClientRect().top < edge) {
          next = index;
        }
      });
      if (lastCard) {
        const rect = lastCard.getBoundingClientRect();
        if (rect.top >= edge && rect.bottom <= window.innerHeight) {
          next = count - 1;
        }
      }
      setState((previous: IndexState) =>
        previous.key === key && previous.index === next ? previous : { key, index: next },
      );
    };

    const observer = createObserverRef.current(() => measure(), {
      rootMargin: `${-Math.round(measurePanelEdge(panelRef.current))}px 0px 0px 0px`,
      threshold: [...THRESHOLDS],
    });
    headings.forEach((heading: Element | null) => {
      if (heading) {
        observer.observe(heading);
      }
    });
    if (lastCard && !headings.includes(lastCard)) {
      observer.observe(lastCard);
    }

    /** Pending animation frame of the scroll and resize listeners, or 0. */
    let frame = 0;
    const scheduleMeasure = (): void => {
      if (frame === 0) {
        frame = window.requestAnimationFrame(() => {
          frame = 0;
          measure();
        });
      }
    };
    window.addEventListener('scroll', scheduleMeasure, { passive: true });
    window.addEventListener('resize', scheduleMeasure, { passive: true });
    /*
     * The page scroll container, when the page does not scroll the window.
     * An ancestor that already overflows is preferred; otherwise the nearest
     * one styled to scroll is used, because the listener is attached once per
     * list, possibly before the page content has loaded.
     */
    const scrollContainer =
      findScrollContainer(panelRef.current) ?? findScrollContainer(panelRef.current, { requireOverflow: false });
    scrollContainer?.addEventListener('scroll', scheduleMeasure, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', scheduleMeasure);
      window.removeEventListener('resize', scheduleMeasure);
      scrollContainer?.removeEventListener('scroll', scheduleMeasure);
      if (frame !== 0) {
        window.cancelAnimationFrame(frame);
      }
    };
    // `key` stands for `layerIds`; the panel ref object is stable.
  }, [key]);

  if (layerIds.length === 0) {
    return { currentLayerId: null, index: -1 };
  }
  const index = state.key === key ? Math.min(state.index, layerIds.length - 1) : 0;
  return { currentLayerId: layerIds[index], index };
}
