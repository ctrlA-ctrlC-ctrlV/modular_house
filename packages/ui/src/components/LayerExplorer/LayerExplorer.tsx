/**
 * LayerExplorer Component
 * =============================================================================
 *
 * PURPOSE:
 * Lets a reader step through the construction of a building part, layer by
 * layer: tabs choose the part (foundation, wall, roof), a sticky panel shows
 * the drawing of the layer being read, and the cards below explain each
 * layer.
 *
 * LAYOUT:
 * <section.layer-explorer>                 sets the sticky offsets
 *   <LayerPanel header={<LayerTabs/>} />    sticky, with sentinel
 *   <div role="tabpanel">
 *     <div.layer-explorer__intro>          part lead and summary; phone only
 *     <ol.layer-explorer__list>            one LayerCard per layer
 *   [<link rel="preload" as="image">]      drawing of the next layer
 * The section is the panel's parent, so the scroll offset the panel writes
 * (`--layer-explorer-scroll-offset`) reaches every card.
 *
 * ARCHITECTURE:
 * - State: only the active part (useHashSelection, which also reads and
 *   writes `#<part>` and resolves `#<layer>` deep links) and the current
 *   layer (useCurrentLayer, measured against the panel's bottom edge).
 *   Everything else is derived.
 * - Tab change: swap panel and list; layer 1 is current at once (the
 *   current-layer state belongs to the id list); when the reader is inside
 *   the explorer, jump without animation so the panel sits at its sticky
 *   top again.
 * - Analytics are injected callbacks: `onTabChange` on a tab change by the
 *   reader, `onLayerView` once per layer after it stays current for 1000ms
 *   (useDwell), `onReachedEnd` once per part per mount when its last layer
 *   becomes current.
 * - The next layer's drawing is preloaded with the request the default
 *   renderer would make (getLayerIllustrationPreload).
 * - A layer deep link (`#walls-frame`) scrolls that layer's heading just
 *   above the panel's bottom edge, so it is the current layer at once.
 * - Both jumps (tab change and deep link) move the element that scrolls the
 *   page, found by findScrollContainer: the window, or a full-height scroll
 *   container when the page sets `overflow: hidden` on `html` and `body`, as
 *   the Modular House site does (scroll-container.ts).
 *
 * EXTENSION POINTS:
 * - `renderIllustration` replaces the drawing renderer of the panel.
 * - New parts and layers are data: `parts` drives tabs, panel and list.
 *
 * LIMITATIONS:
 * - The hash is read on mount only; a later in-page link to `#roof` does not
 *   switch tabs (useHashSelection).
 * - The hash is written with `history.replaceState`, so a router's own
 *   location state does not see tab changes.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.2 New components", LayerExplorer,
 * section "3.4 Responsive layout", section "2. Assets" (preload) and section
 * "5. Analytics"; specs/014-info-page/implementation-script.md, section
 * "Worklist", task T13.
 *
 * =============================================================================
 */

import React, { useCallback, useEffect, useId, useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import type { BuildLayer, BuildPart, BuildPartId, LayerIllustration } from './layer-explorer.types';
import { useHashSelection } from './useHashSelection';
import { findLayerHeading, measurePanelEdge, useCurrentLayer } from './useCurrentLayer';
import { useDwell } from './useDwell';
import { findScrollContainer, scrollContainerBy } from './scroll-container';
import { LayerTabs, getLayerTabId, type LayerTabItem } from '../LayerTabs/LayerTabs';
import { LayerPanel, getLayerIllustrationPreload } from '../LayerPanel/LayerPanel';
import { LayerCard } from '../LayerCard/LayerCard';
import './LayerExplorer.css';

/* =============================================================================
   SECTION 1: TYPE DEFINITIONS AND CONSTANTS
   ============================================================================= */

/** Sticky top of the panel, in pixels: the height of the site header above it. */
export interface StickyTopOffset {
  /** Above 640px. */
  desktop: number;
  /** At 640px and below. */
  phone: number;
}

/** Payload of `onLayerView`. */
export interface LayerViewEvent {
  /** Part being explored. */
  partId: BuildPartId;
  /** Layer that stayed current for the dwell time. */
  layerId: string;
}

/** Props of the LayerExplorer component. */
export interface LayerExplorerProps {
  /** Parts in tab order; the first is the default. */
  parts: ReadonlyArray<BuildPart>;
  /**
   * Part shown when the URL hash names none.
   * @default the id of the first part
   */
  initialPartId?: BuildPartId;
  /** Sticky top of the panel: 64 desktop and 56 phone on the How We Build page. */
  stickyTopOffset: StickyTopOffset;
  /**
   * Called when the reader selects another part.
   * @default undefined
   */
  onTabChange?: (partId: BuildPartId) => void;
  /**
   * Called once per layer after it stays current for one second.
   * @default undefined
   */
  onLayerView?: (event: LayerViewEvent) => void;
  /**
   * Called once per part per mount when its last layer becomes current.
   * @default undefined
   */
  onReachedEnd?: (partId: BuildPartId) => void;
  /**
   * Renders a drawing in the panel.
   * @default renderLayerIllustration
   */
  renderIllustration?: (illustration: LayerIllustration) => ReactNode;
  /**
   * Accessible name of the tab list.
   * @default 'Part of the building'
   */
  tabsAriaLabel?: string;
  /**
   * Optional class name appended to the root element.
   * @default undefined
   */
  className?: string;
}

/** Dwell time before `onLayerView`, in milliseconds (specs/014-info-page/plan.md, section "5. Analytics"). */
const LAYER_VIEW_DWELL_MS = 1000;

/** Style object that also carries CSS custom properties. */
type StyleWithCustomProperties = CSSProperties & Record<`--${string}`, string>;

/* =============================================================================
   SECTION 2: COMPONENT IMPLEMENTATION
   ============================================================================= */

/**
 * LayerExplorer
 *
 * @param props - Configuration conforming to LayerExplorerProps.
 * @returns The explorer section, or null when there are no parts.
 */
export const LayerExplorer: React.FC<LayerExplorerProps> = ({
  parts,
  initialPartId,
  stickyTopOffset,
  onTabChange,
  onLayerView,
  onReachedEnd,
  renderIllustration,
  tabsAriaLabel = 'Part of the building',
  className,
}) => {
  const rootRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const tabpanelId = `${useId()}layers`;

  /* ---- Active part, from the hash or the default ---- */
  const { activePartId, selectPart, initialLayerId } = useHashSelection({
    parts,
    defaultPartId: initialPartId ?? parts[0]?.id ?? '',
  });
  const partIndex = Math.max(
    0,
    parts.findIndex((candidate: BuildPart) => candidate.id === activePartId),
  );
  const activePart: BuildPart | undefined = parts[partIndex];
  const layers: ReadonlyArray<BuildLayer> = activePart?.layers ?? [];

  /* ---- Current layer, measured against the panel edge ---- */
  const layerIds = useMemo(() => layers.map((item: BuildLayer) => item.id), [layers]);
  const { currentLayerId, index } = useCurrentLayer({ layerIds, panelRef });
  const currentLayer: BuildLayer | undefined = layers[Math.max(0, index)];
  const nextLayer: BuildLayer | undefined = index >= 0 ? layers[index + 1] : undefined;

  /* ---- Latest callbacks and part id, refreshed after every commit ---- */
  const latestRef = useRef({ onTabChange, onLayerView, onReachedEnd, activePartId });
  useEffect(() => {
    latestRef.current = { onTabChange, onLayerView, onReachedEnd, activePartId };
  });

  /* ---- onLayerView: once per layer after the dwell time ---- */
  useDwell(currentLayerId, LAYER_VIEW_DWELL_MS, (layerId: string) => {
    latestRef.current.onLayerView?.({ partId: latestRef.current.activePartId, layerId });
  });

  /* ---- onReachedEnd: once per part per mount ---- */
  const reachedEndRef = useRef<Set<BuildPartId>>(new Set());
  useEffect(() => {
    if (!activePart || layers.length === 0 || index !== layers.length - 1) {
      return;
    }
    if (!reachedEndRef.current.has(activePart.id)) {
      reachedEndRef.current.add(activePart.id);
      latestRef.current.onReachedEnd?.(activePart.id);
    }
  }, [activePart, layers.length, index]);

  /* ---- Deep link to a layer: scroll it into the reading position once ---- */
  // The heading is placed 1px above the panel's bottom edge, the position at
  // which useCurrentLayer counts a layer as reached. Aligning the card's top
  // to the edge (scrollIntoView with the cards' scroll margin) would leave
  // the heading below it and make the previous layer current.
  useEffect(() => {
    const card = initialLayerId ? document.getElementById(initialLayerId) : null;
    if (!card) {
      return;
    }
    const edge = measurePanelEdge(panelRef.current);
    const headingTop = findLayerHeading(card).getBoundingClientRect().top;
    scrollContainerBy(findScrollContainer(rootRef.current), Math.ceil(headingTop - edge + 1));
  }, [initialLayerId]);

  /* ---- Tab change ---- */
  const handleSelect = useCallback(
    (partId: BuildPartId) => {
      if (partId === activePartId) {
        return;
      }
      selectPart(partId);
      latestRef.current.onTabChange?.(partId);

      // Inside the explorer the root has scrolled above the panel's sticky
      // top: jump back so the panel and layer 1 of the new list are in place.
      const root = rootRef.current;
      const panel = panelRef.current;
      if (root && panel) {
        const stickyTop = Number.parseFloat(getComputedStyle(panel).top);
        const offset = Number.isFinite(stickyTop) ? stickyTop : 0;
        const rootTop = root.getBoundingClientRect().top;
        if (rootTop < offset) {
          scrollContainerBy(findScrollContainer(root), rootTop - offset);
        }
      }
    },
    [activePartId, selectPart],
  );

  if (!activePart || !currentLayer) {
    return null;
  }

  const tabs: ReadonlyArray<LayerTabItem> = parts.map((candidate: BuildPart) => ({
    id: candidate.id,
    label: candidate.tabLabel,
    controlsId: tabpanelId,
  }));
  const style: StyleWithCustomProperties = {
    '--layer-explorer-sticky-desktop': `${stickyTopOffset.desktop}px`,
    '--layer-explorer-sticky-phone': `${stickyTopOffset.phone}px`,
  };
  const preload = nextLayer ? getLayerIllustrationPreload(nextLayer.illustration) : null;
  const rootClassName = ['layer-explorer', className ?? ''].filter(Boolean).join(' ');

  return (
    <section ref={rootRef} className={rootClassName} style={style}>
      <LayerPanel
        ref={panelRef}
        part={activePart}
        partIndex={partIndex}
        partCount={parts.length}
        currentLayer={currentLayer}
        renderIllustration={renderIllustration}
        header={
          <LayerTabs tabs={tabs} activeId={activePart.id} onSelect={handleSelect} ariaLabel={tabsAriaLabel} />
        }
      />
      <div
        id={tabpanelId}
        role="tabpanel"
        aria-labelledby={getLayerTabId(tabpanelId, activePart.id)}
        className="layer-explorer__tabpanel"
      >
        <div className="layer-explorer__intro">
          <p className="layer-explorer__intro-text">{`${activePart.lead} ${activePart.summary}`}</p>
        </div>
        <ol className="layer-explorer__list">
          {layers.map((item: BuildLayer) => (
            <li key={item.id} className="layer-explorer__item">
              <LayerCard layer={item} isCurrent={item.id === currentLayerId} />
            </li>
          ))}
        </ol>
      </div>
      {preload && (
        <link
          rel="preload"
          as="image"
          href={preload.href}
          imageSrcSet={preload.srcSet}
          imageSizes={preload.sizes}
          type={preload.type}
        />
      )}
    </section>
  );
};
