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
 *   computed `top` plus its height.
 * - The current layer is the last one whose heading has passed above that
 *   edge.
 * - At the end of the list, when the last card is entirely visible below the
 *   edge, the last layer is current even if its heading has not reached the
 *   edge (the page may not scroll far enough for it to do so).
 * - When nothing has passed, the first layer is current.
 *
 * ARCHITECTURE:
 * - One observer per list: it watches every layer heading (the first `h1` to
 *   `h6` inside the element whose id is the layer id, or the element itself)
 *   plus the last card. Its root margin cuts the panel area off the top of
 *   the viewport, so heading crossings at the edge produce entries.
 * - Entries update a set of passed layer indices and an end-of-list flag; the
 *   index is derived from them on every callback.
 * - The state stores the ids it belongs to, so a new list reads as layer 1
 *   from its first render, before the new observer reports.
 * - Observers are disconnected on unmount and when the ids change; a new
 *   array with the same ids keeps the observer.
 *
 * EXTENSION POINTS:
 * - `createObserver` replaces IntersectionObserver, for tests or another
 *   scrolling model (for example a scroll container with its own root).
 *
 * LIMITATIONS:
 * - The edge is measured when the observer is created. A panel that changes
 *   height later keeps the old root margin until the ids change.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.3 New hooks", useCurrentLayer;
 * specs/014-info-page/implementation-script.md, section "Worklist", task T11.
 *
 * =============================================================================
 */

import { useEffect, useRef, useState, type RefObject } from 'react';

/* =============================================================================
   SECTION 1: TYPE DEFINITIONS
   ============================================================================= */

/** Fields of an IntersectionObserver entry that the hook reads. */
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

/** Thresholds: crossings of the edge (0) and full visibility of the last card (1). */
const THRESHOLDS: ReadonlyArray<number> = [0, 1];

/** Selector of the heading inside a layer card. */
const HEADING_SELECTOR = 'h1, h2, h3, h4, h5, h6';

/**
 * Returns the distance in pixels from the top of the viewport to the bottom
 * of the stuck panel: its computed `top` (0 when not positioned) plus its
 * height.
 */
function measurePanelEdge(panel: HTMLElement | null): number {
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

    /** Heading element -> layer index. */
    const headingIndex = new Map<Element, number>();
    layerIds.forEach((id, index) => {
      const card = document.getElementById(id);
      if (card) {
        headingIndex.set(card.querySelector(HEADING_SELECTOR) ?? card, index);
      }
    });
    const lastCard = document.getElementById(layerIds[count - 1]);

    const edge = measurePanelEdge(panelRef.current);
    const passed = new Set<number>();
    let lastCardVisible = false;

    const observer = createObserverRef.current(
      (entries: ReadonlyArray<LayerObserverEntry>) => {
        entries.forEach((entry: LayerObserverEntry) => {
          const index = headingIndex.get(entry.target);
          if (index !== undefined) {
            const edgeTop = entry.rootBounds?.top ?? edge;
            if (entry.boundingClientRect.top < edgeTop) {
              passed.add(index);
            } else {
              passed.delete(index);
            }
          }
          if (entry.target === lastCard) {
            lastCardVisible = entry.isIntersecting && entry.intersectionRatio >= 1;
          }
        });
        const next = lastCardVisible ? count - 1 : Math.max(0, ...passed);
        setState((previous: IndexState) =>
          previous.key === key && previous.index === next ? previous : { key, index: next },
        );
      },
      { rootMargin: `${-Math.round(edge)}px 0px 0px 0px`, threshold: [...THRESHOLDS] },
    );

    headingIndex.forEach((_index: number, element: Element) => observer.observe(element));
    if (lastCard && !headingIndex.has(lastCard)) {
      observer.observe(lastCard);
    }
    return () => observer.disconnect();
    // `key` stands for `layerIds`; the panel ref object is stable.
  }, [key]);

  if (layerIds.length === 0) {
    return { currentLayerId: null, index: -1 };
  }
  const index = state.key === key ? Math.min(state.index, layerIds.length - 1) : 0;
  return { currentLayerId: layerIds[index], index };
}
