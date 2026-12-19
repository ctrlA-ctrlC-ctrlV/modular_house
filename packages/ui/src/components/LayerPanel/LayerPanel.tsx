/**
 * LayerPanel Component
 * =============================================================================
 *
 * PURPOSE:
 * The sticky panel of the layer explorer. It shows the drawing of the layer
 * being read, the part summary, a "Now reading" line and a segmented
 * progress bar, so the reader always sees where a layer sits in the build-up
 * while the cards scroll beneath.
 *
 * LAYOUT:
 * <div.layer-panel (sticky)>
 *   [header slot, e.g. the part tabs]
 *   <div.layer-panel__body>
 *     <div.layer-panel__figure>  reserved box: 400px tall (250px on phone)
 *     <div.layer-panel__summary> kicker, h2, lead + summary, "Now reading",
 *                                 progress, scroll hint
 * </div>
 * <div.layer-panel__sentinel>    zero-height marker right after the panel
 * Desktop: 12-column grid, drawing 8 columns, summary 4. Tablet: 8 columns,
 * 5 and 3. Phone: stacked; kicker, title, lead and hint are hidden because
 * the explorer shows the part summary as the first list item
 * (specs/014-info-page/plan.md, section "3.4 Responsive layout").
 *
 * ARCHITECTURE:
 * - Presentational: the explorer passes the part and the current layer.
 * - The ref is forwarded to the sticky panel element, so the explorer can
 *   measure the reading edge (useCurrentLayer) from the same element.
 * - "Now reading" is shown at once, and announced through a visually hidden
 *   `aria-live="polite"` region that follows it only after 500ms without
 *   change, so fast scrolling does not flood screen readers.
 * - Progress: one segment per marker position (T02 helpers); every segment
 *   up to the current position is filled ("Decisions already made", item 9,
 *   specs/014-info-page/implementation-script.md).
 * - Drawings cross-fade over 200ms: the previous drawing stays, hidden from
 *   assistive technology, while the new one fades in. Under
 *   `prefers-reduced-motion: reduce` the panel gets a modifier class and the
 *   swap is immediate.
 * - The sentinel and an IntersectionObserver (plus a frame-throttled scroll
 *   listener for jumps) add `layer-panel--overlaid` once content scrolls
 *   beneath the panel, which fades in the overlay shadow over 300ms.
 * - The panel writes its sticky top plus its height to
 *   `--layer-explorer-scroll-offset` on its parent element, which the layer
 *   cards use as `scroll-margin-top` (task T08); a ResizeObserver keeps the
 *   value current.
 *
 * EXTENSION POINTS:
 * - `renderIllustration` replaces the drawing renderer (for example an
 *   interactive drawing).
 * - `header` places content (the part tabs) inside the sticky panel.
 * - `labels` replaces the panel wording.
 * - `--layer-panel-sticky-top` on an ancestor sets the sticky offset.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.2 New components", LayerPanel;
 * specs/014-info-page/design/README.md, section "Display rules from the
 * canvas"; specs/014-info-page/design/canvas/PicExplorerD.dc.html,
 * PicExplorerT.dc.html and PicExplorerM.dc.html (panel markup).
 *
 * =============================================================================
 */

import { forwardRef, useCallback, useEffect, useRef, useState, type ForwardedRef, type ReactNode } from 'react';
import type { BuildLayer, BuildPart, LayerIllustration } from '../LayerExplorer/layer-explorer.types';
import { formatPartLabel, getProgressSegments, getSegmentIndex } from '../LayerExplorer/layer-explorer.utils';
import { measurePanelEdge } from '../LayerExplorer/useCurrentLayer';
import { useMediaQuery } from '../FeatureSection/useMediaQuery';
import './LayerPanel.css';

/* =============================================================================
   SECTION 1: TYPE DEFINITIONS AND CONSTANTS
   ============================================================================= */

/** Wording of the panel. */
export interface LayerPanelLabels {
  /** Label before the current layer, without the colon. */
  nowReading: string;
  /** Hint under the progress bar. */
  scrollHint: string;
  /** Formats the number of layer positions in a part. */
  formatLayerCount: (count: number) => string;
}

/** Wording used by the How We Build page. */
export const DEFAULT_LAYER_PANEL_LABELS: Readonly<LayerPanelLabels> = {
  nowReading: 'Now reading',
  scrollHint: 'Scroll down through each layer',
  formatLayerCount: (count: number) => `${count} layers`,
};

/** Props of the LayerPanel component. */
export interface LayerPanelProps {
  /** Part being explored. */
  part: BuildPart;
  /** Zero-based position of the part among all parts. */
  partIndex: number;
  /** Number of parts. */
  partCount: number;
  /** Layer being read; its drawing is shown. */
  currentLayer: BuildLayer;
  /**
   * Renders a drawing in the reserved box.
   * @default renderLayerIllustration
   */
  renderIllustration?: (illustration: LayerIllustration) => ReactNode;
  /**
   * Content placed at the top of the sticky panel, such as the part tabs.
   * @default undefined
   */
  header?: ReactNode;
  /**
   * Wording of the panel.
   * @default DEFAULT_LAYER_PANEL_LABELS
   */
  labels?: Readonly<LayerPanelLabels>;
  /**
   * Optional class name appended to the panel element.
   * @default undefined
   */
  className?: string;
}

/** Delay before the live region repeats "Now reading", in milliseconds. */
const ANNOUNCE_DELAY_MS = 500;

/** Cross-fade duration between drawings, in milliseconds; matches the CSS. */
const CROSS_FADE_MS = 200;

/** Media query of the reduced-motion preference. */
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * `sizes` of raster drawings: full width less the phone padding up to 640px;
 * about half the viewport on tablet, where the box spans 5 of 8 columns
 * (about 420px of image at 834px); otherwise at most the 640px the drawing
 * occupies in the 400px box (360px of image height inside 20px padding).
 */
const RASTER_SIZES = '(max-width: 640px) calc(100vw - 40px), (max-width: 1024px) 50vw, 640px';

/** Detects a `.webp` candidate URL in a srcSet. */
const WEBP_CANDIDATE_TEST = /\.webp(?=\s|,|$)/;

/** Matches the `.webp` extension of every srcSet candidate URL, for replacement. */
const WEBP_CANDIDATE_PATTERN = /\.webp(?=\s|,|$)/g;

/* =============================================================================
   SECTION 2: DEFAULT ILLUSTRATION RENDERER
   ============================================================================= */

/** Image request a browser makes for a drawing rendered by the default renderer. */
export interface LayerIllustrationPreload {
  /** URL, for drawings without a srcSet. */
  href?: string;
  /** Candidate list, for drawings with a srcSet. */
  srcSet?: string;
  /** `sizes` that goes with `srcSet`. */
  sizes?: string;
  /** MIME type, so browsers that cannot decode it skip the preload. */
  type?: string;
}

/**
 * Describes the request the default renderer leads a modern browser to make:
 * the AVIF candidates for a WebP srcSet, the srcSet itself for other raster
 * formats, or the plain `src` (SVG). The explorer turns it into a
 * `<link rel="preload" as="image">` for the next layer.
 *
 * @param illustration - Drawing descriptor of a layer.
 */
export function getLayerIllustrationPreload(illustration: LayerIllustration): LayerIllustrationPreload {
  const { src, srcSet } = illustration;
  if (srcSet === undefined) {
    return { href: src };
  }
  if (WEBP_CANDIDATE_TEST.test(srcSet)) {
    return { srcSet: srcSet.replace(WEBP_CANDIDATE_PATTERN, '.avif'), sizes: RASTER_SIZES, type: 'image/avif' };
  }
  return { srcSet, sizes: RASTER_SIZES };
}

/**
 * Default drawing renderer.
 *
 * - With a WebP `srcSet` (raster drawings): a `<picture>` with an AVIF
 *   source, derived by swapping `.webp` for `.avif` in each candidate (the
 *   export script writes both formats with the same stem), a WebP source,
 *   and a WebP `<img>` fallback.
 * - With a `srcSet` of another format: an `<img>` carrying that `srcSet`.
 * - Without `srcSet` (SVG drawings): a plain `<img>`.
 * Both carry `width` and `height`, so the browser reserves the aspect ratio
 * before the file loads.
 *
 * @param illustration - Drawing descriptor of a layer.
 */
export function renderLayerIllustration(illustration: LayerIllustration): ReactNode {
  const { src, srcSet, width, height, alt } = illustration;
  const isWebpSet = srcSet !== undefined && WEBP_CANDIDATE_TEST.test(srcSet);
  const image = (
    <img
      className="layer-panel__image"
      src={src}
      srcSet={srcSet !== undefined && !isWebpSet ? srcSet : undefined}
      sizes={srcSet !== undefined && !isWebpSet ? RASTER_SIZES : undefined}
      width={width}
      height={height}
      alt={alt}
      decoding="async"
    />
  );
  if (srcSet === undefined || !isWebpSet) {
    return image;
  }
  return (
    <picture>
      <source type="image/avif" srcSet={getLayerIllustrationPreload(illustration).srcSet} sizes={RASTER_SIZES} />
      <source type="image/webp" srcSet={srcSet} sizes={RASTER_SIZES} />
      {image}
    </picture>
  );
}

/* =============================================================================
   SECTION 3: COMPONENT IMPLEMENTATION
   ============================================================================= */

/**
 * Cross-fade state: the drawing last rendered (to detect a swap) and, during
 * a cross-fade, the one leaving. The current slot always renders the
 * descriptor from props, so two layers sharing a file still show their own
 * alt text and sizes.
 */
interface DrawingState {
  last: LayerIllustration;
  previous: LayerIllustration | null;
}

/**
 * LayerPanel
 *
 * @param props - Configuration conforming to LayerPanelProps.
 * @param forwardedRef - Receives the sticky panel element.
 * @returns The sticky panel followed by its zero-height sentinel.
 */
const LayerPanelComponent = (
  {
    part,
    partIndex,
    partCount,
    currentLayer,
    renderIllustration = renderLayerIllustration,
    header,
    labels = DEFAULT_LAYER_PANEL_LABELS,
    className,
  }: LayerPanelProps,
  forwardedRef: ForwardedRef<HTMLDivElement>,
) => {
  const panelRef = useRef<HTMLDivElement | null>(null);

  /** Stores the panel element internally and passes it to the forwarded ref. */
  const setPanelRef = useCallback(
    (element: HTMLDivElement | null) => {
      panelRef.current = element;
      if (typeof forwardedRef === 'function') {
        forwardedRef(element);
      } else if (forwardedRef) {
        forwardedRef.current = element;
      }
    },
    [forwardedRef],
  );
  const sentinelRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const [overlaid, setOverlaid] = useState(false);

  /* ---- "Now reading": shown at once, announced after a quiet period ---- */
  const nowText = `${currentLayer.marker}. ${currentLayer.name}`;
  const [announcedText, setAnnouncedText] = useState(nowText);
  useEffect(() => {
    const timer = setTimeout(() => setAnnouncedText(nowText), ANNOUNCE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [nowText]);

  /* ---- Drawing cross-fade (derived state, updated during render) ---- */
  const illustration = currentLayer.illustration;
  const [drawings, setDrawings] = useState<DrawingState>({ last: illustration, previous: null });
  if (drawings.last !== illustration) {
    const swapped = drawings.last.src !== illustration.src;
    setDrawings({
      last: illustration,
      previous: swapped && !reducedMotion ? drawings.last : drawings.previous,
    });
  }
  useEffect(() => {
    if (!drawings.previous) {
      return undefined;
    }
    const timer = setTimeout(
      () => setDrawings((state: DrawingState) => ({ ...state, previous: null })),
      CROSS_FADE_MS,
    );
    return () => clearTimeout(timer);
  }, [drawings.previous]);

  /* ---- Overlaid state: sentinel above the panel's bottom edge ---- */
  useEffect(() => {
    const panel = panelRef.current;
    const sentinel = sentinelRef.current;
    if (!panel || !sentinel) {
      return undefined;
    }
    const measure = (): void => {
      setOverlaid(sentinel.getBoundingClientRect().top < panel.getBoundingClientRect().bottom - 0.5);
    };
    let frame = 0;
    const scheduleMeasure = (): void => {
      if (frame === 0) {
        frame = window.requestAnimationFrame(() => {
          frame = 0;
          measure();
        });
      }
    };
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(() => measure(), {
            rootMargin: `${-Math.round(measurePanelEdge(panel))}px 0px 0px 0px`,
            threshold: [0],
          });
    observer?.observe(sentinel);
    window.addEventListener('scroll', scheduleMeasure, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', scheduleMeasure);
      if (frame !== 0) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, []);

  /* ---- Scroll offset for the cards: sticky top plus panel height ---- */
  useEffect(() => {
    const panel = panelRef.current;
    const host = panel?.parentElement;
    if (!panel || !host) {
      return undefined;
    }
    const publish = (): void => {
      host.style.setProperty('--layer-explorer-scroll-offset', `${Math.round(measurePanelEdge(panel))}px`);
    };
    publish();
    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => publish());
    resizeObserver?.observe(panel);
    window.addEventListener('resize', publish, { passive: true });
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', publish);
      host.style.removeProperty('--layer-explorer-scroll-offset');
    };
  }, []);

  /* ---- Derived display values ---- */
  const segmentCount = getProgressSegments(part.layers);
  const currentSegment = getSegmentIndex(part.layers, currentLayer.id);
  const rootClassName = [
    'layer-panel',
    overlaid ? 'layer-panel--overlaid' : '',
    reducedMotion ? 'layer-panel--reduced-motion' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      <div ref={setPanelRef} className={rootClassName}>
        {header !== undefined && <div className="layer-panel__header">{header}</div>}
        <div className="layer-panel__body">
          <div className="layer-panel__figure">
            {drawings.previous && (
              <div
                key={drawings.previous.src}
                className="layer-panel__drawing layer-panel__drawing--leaving"
                aria-hidden="true"
              >
                {renderIllustration(drawings.previous)}
              </div>
            )}
            <div
              key={illustration.src}
              className={`layer-panel__drawing${drawings.previous ? ' layer-panel__drawing--entering' : ''}`}
            >
              {renderIllustration(illustration)}
            </div>
          </div>
          <div className="layer-panel__summary">
            <p className="layer-panel__kicker">
              {`${formatPartLabel(partIndex, partCount)} · ${labels.formatLayerCount(segmentCount)}`}
            </p>
            <h2 className="layer-panel__title">{part.title}</h2>
            <p className="layer-panel__lead">{`${part.lead} ${part.summary}`}</p>
            <div className="layer-panel__reading">
              <p className="layer-panel__now" aria-hidden="true">
                <span className="layer-panel__now-label">{`${labels.nowReading}: `}</span>
                {nowText}
              </p>
              <p className="layer-panel__announcer" aria-live="polite">
                {`${labels.nowReading}: ${announcedText}`}
              </p>
              <div className="layer-panel__progress" aria-hidden="true">
                {[...Array(segmentCount).keys()].map((index: number) => (
                  <span
                    key={index}
                    className={`layer-panel__segment${index <= currentSegment ? ' layer-panel__segment--filled' : ''}`}
                  />
                ))}
              </div>
            </div>
            <p className="layer-panel__hint">
              <svg
                className="layer-panel__hint-icon"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 5v14M6 13l6 6 6-6" />
              </svg>
              {labels.scrollHint}
            </p>
          </div>
        </div>
      </div>
      <div ref={sentinelRef} className="layer-panel__sentinel" aria-hidden="true" />
    </>
  );
};

/** The sticky layer panel; the ref receives the panel element. */
export const LayerPanel = forwardRef<HTMLDivElement, LayerPanelProps>(LayerPanelComponent);
LayerPanel.displayName = 'LayerPanel';
