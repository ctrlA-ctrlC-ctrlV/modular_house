/**
 * HowWeBuild Route Component
 * =============================================================================
 *
 * PURPOSE:
 * Top-level page component for the /how-we-build route: an information page
 * that explains what is inside every Modular House structure, layer by layer,
 * and ends with a size picker that opens the quick enquiry form.
 *
 * LAYOUT (specs/014-info-page/plan.md, section "Summary", page order):
 * Header and footer are supplied by TemplateLayout; this component renders
 * everything between them.
 * Section 1 -- Hero (HeroWithSideText, overlay header, CTA to #explore)
 * Section 2 -- Stat strip (StatsBar, dark)
 * Section 3 -- Explorer intro and layer explorer (one section, id "explore")
 * Section 4 -- Questions to ask any builder (BuilderChecklist, id "checklist")
 * Section 5 -- Size picker and quote (SizeQuotePicker, id "quote")
 * Modal     -- Quick enquiry form (EnquiryFormModal), opened by the quote button
 *
 * ARCHITECTURE:
 * - Purely presentational composition: every word, number and image comes
 *   from the data files of tasks T03 to T05 and T16
 *   (src/data/how-we-build-data.ts, how-we-build-checklist.ts and
 *   how-we-build-sizes.ts), and every section is a generic component from
 *   @modular-house/ui configured through props
 *   (specs/014-info-page/plan.md, section "Design Principles", item 1).
 * - Sizes and prices are derived from the product catalogue by
 *   selectQuoteSizes(); no price is written in this file.
 * - The quote button opens EnquiryFormModal with the picked size in
 *   "Preferred Room Size", and the enquiry is submitted the way
 *   GardenRoom.tsx submits its quick form, with sourcePage 'how-we-build'
 *   (specs/014-info-page/implementation-script.md, section "Decisions already
 *   made", item 7).
 * - No SEO tags: TemplateLayout injects them from routes-metadata.ts.
 * - The page holds only two pieces of state: whether the enquiry form is
 *   open, and the room size it opens with.
 * - Analytics are injected callbacks (specs/014-info-page/plan.md, section
 *   "Design Principles", item 1, and section "5. Analytics"): the UI
 *   components expose optional callback props, and this page passes thin
 *   wrappers that translate each callback into one typed `trackEvent` call
 *   (src/analytics/events.ts). Consent gating and the Google tag transport
 *   stay inside that adapter, so no component knows how events are sent.
 *
 * EXTENSION POINTS:
 * - A new tracked interaction is one event in AnalyticsEventMap plus one
 *   wrapper in Section 2 of this file, passed to the component's callback
 *   prop; neither the components nor trackEvent change.
 * - A new section is a new block in the returned tree, fed from the data
 *   file; spacing that belongs to the page goes in HowWeBuild.css.
 *
 * =============================================================================
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BuilderChecklist,
  EnquiryFormModal,
  HeroWithSideText,
  LayerExplorer,
  SizeQuotePicker,
  StatsBar,
  type BuildPartId,
  type EnquiryFormData,
  type LayerViewEvent,
  type StickyTopOffset,
} from '@modular-house/ui';
import { apiClient } from '../lib/apiClient';
import { trackEvent } from '../analytics/events';
import { useHeaderConfig } from '../components/HeaderContext';
import { formatPriceCents } from '../components/ProductConfigurator/utils';
import {
  HOW_WE_BUILD_CHECKLIST_COPY,
  HOW_WE_BUILD_HERO,
  HOW_WE_BUILD_HERO_IMAGE,
  HOW_WE_BUILD_INTRO,
  HOW_WE_BUILD_PARTS,
  HOW_WE_BUILD_QUOTE_COPY,
  HOW_WE_BUILD_STATS,
  HOW_WE_BUILD_STATS_LABEL,
} from '../data/how-we-build-data';
import { BUILDER_CHECKLIST } from '../data/how-we-build-checklist';
import { DEFAULT_QUOTE_SIZE_ID, formatRoomSizeLabel, selectQuoteSizes } from '../data/how-we-build-sizes';
import './HowWeBuild.css';

/* =============================================================================
   SECTION 1: PAGE CONSTANTS
   ============================================================================= */

/**
 * Distance from the top of the viewport at which the explorer panel sticks,
 * at each breakpoint. Zero on this page: the header is an overlay
 * (`positionOver`) that scrolls away with the hero, so nothing is fixed at
 * the top, and the 64px and 56px offsets of plan section "3.2 New
 * components" (sized for a fixed header) left a strip above the panel in
 * which the list showed through. Owner decision of 2026-12-18, recorded in
 * specs/014-info-page/T23-responsive-a11y/change-log.md. A page with a fixed
 * header passes that header's height instead.
 */
const STICKY_TOP_OFFSET: StickyTopOffset = { desktop: 0, phone: 0 };

/** `sourcePage` value recorded with every enquiry sent from this page (accepted by the API since T05A). */
const ENQUIRY_SOURCE_PAGE = 'how-we-build';

/** Product category of every size offered on this page (all sizes are garden rooms). */
const ENQUIRY_PRODUCT = 'Garden Room';

/** Id of the intro heading, which names the explorer section. */
const EXPLORE_HEADING_ID = 'how-we-build-explore-heading';

/* =============================================================================
   SECTION 2: ANALYTICS CALLBACKS
   =============================================================================
   Thin adapters from component callbacks to the event table of
   specs/014-info-page/plan.md, section "5. Analytics". They hold no state and
   depend on nothing in the component, so they are declared at module scope:
   their identity is stable across renders and the components never see a
   changed callback prop. Payloads carry data ids (part, layer and size ids),
   not display labels.
   ============================================================================= */

/** `tab_view`: the reader selected another explorer tab. */
function trackTabView(partId: BuildPartId): void {
  trackEvent('tab_view', { tab: partId });
}

/** `layer_view`: a layer stayed current for one second (once per layer per page view). */
function trackLayerView(event: LayerViewEvent): void {
  trackEvent('layer_view', { tab: event.partId, layer: event.layerId });
}

/** `reached_end`: the last layer of a part became current. */
function trackReachedEnd(partId: BuildPartId): void {
  trackEvent('reached_end', { tab: partId });
}

/**
 * `checklist_copy`: the checklist text was copied. The copy path reported by
 * BuilderChecklist (Clipboard API or selection fallback) is not part of the
 * event, so the callback ignores its argument.
 */
function trackChecklistCopy(): void {
  trackEvent('checklist_copy', {});
}

/** `size_pick`: the reader picked a room size. */
function trackSizePick(sizeId: string): void {
  trackEvent('size_pick', { size: sizeId });
}

/** `quote_click`: the reader pressed "Get a Free Quote" for a size. */
function trackQuoteClick(sizeId: string): void {
  trackEvent('quote_click', { size: sizeId });
}

/* =============================================================================
   SECTION 3: COMPONENT
   ============================================================================= */

const HowWeBuild: React.FC = () => {
  /* ---------------------------------------------------------------------------
     Header Configuration
     ---------------------------------------------------------------------------
     The header overlays the hero photograph (dark variant, absolute
     position). The cleanup restores the same configuration, matching the
     other overlay pages, so a route change does not flash a different header.
     --------------------------------------------------------------------------- */
  const { setHeaderConfig } = useHeaderConfig();
  useEffect(() => {
    setHeaderConfig({ variant: 'dark', positionOver: true });
    return () => {
      setHeaderConfig({ variant: 'dark', positionOver: true });
    };
  }, [setHeaderConfig]);

  /* ---------------------------------------------------------------------------
     Quote Sizes
     ---------------------------------------------------------------------------
     Derived once from the product catalogue, in catalogue order.
     --------------------------------------------------------------------------- */
  const quoteSizes = useMemo(() => selectQuoteSizes(), []);

  /* ---------------------------------------------------------------------------
     Enquiry Form State
     ---------------------------------------------------------------------------
     `enquiryRoomSize` is the text placed in "Preferred Room Size" when the
     form opens, e.g. 'The Compact (15m²)'. The visitor can still edit it.
     --------------------------------------------------------------------------- */
  const [isEnquiryOpen, setIsEnquiryOpen] = useState(false);
  const [enquiryRoomSize, setEnquiryRoomSize] = useState('');

  /**
   * Records the quote click, then opens the enquiry form for the size picked
   * in SizeQuotePicker. An id not found in the catalogue (not expected, since
   * the picker only offers catalogue sizes) opens the form with the field
   * left empty.
   */
  const handleQuoteRequest = useCallback(
    (sizeId: string): void => {
      trackQuoteClick(sizeId);
      const size = quoteSizes.find((candidate) => candidate.id === sizeId);
      setEnquiryRoomSize(size ? formatRoomSizeLabel(size) : '');
      setIsEnquiryOpen(true);
    },
    [quoteSizes],
  );

  /**
   * Maps the EnquiryFormModal payload to the API schema, as GardenRoom.tsx
   * does: `preferredProduct` is the validated product category, and the
   * free-text room size travels in `message` so the sales team sees it.
   */
  const handleEnquirySubmit = useCallback(async (data: EnquiryFormData): Promise<void> => {
    await apiClient.submitEnquiry({
      firstName: data.firstName,
      email: data.email,
      phone: data.phone,
      address: data.address,
      preferredProduct: ENQUIRY_PRODUCT,
      message: data.roomSize ? `Preferred room size: ${data.roomSize}` : undefined,
      consent: data.consent,
      website: data.website,
      sourcePage: ENQUIRY_SOURCE_PAGE,
    });
  }, []);

  const handleEnquiryClose = useCallback((): void => {
    setIsEnquiryOpen(false);
  }, []);

  return (
    <div className="how-we-build">
      {/* ===================================================================
          Section 1 -- Hero
          ===================================================================
          HeroWithSideText (decision recorded in
          specs/014-info-page/T16-hero-choice/change-log.md, section "Decision:
          `HeroWithSideText`"). The CTA is a
          plain in-page anchor to the explorer intro, so no router link
          renderer is passed; the hero's own explore link is hidden because
          it would duplicate the CTA. Height and text placement are set by
          the `how-we-build__hero` class in HowWeBuild.css.
          =================================================================== */}
      <HeroWithSideText
        className="how-we-build__hero"
        backgroundImage={HOW_WE_BUILD_HERO_IMAGE.src}
        backgroundImageWebP={HOW_WE_BUILD_HERO_IMAGE.srcSetWebP}
        backgroundImageAvif={HOW_WE_BUILD_HERO_IMAGE.srcSetAvif}
        subtitle={HOW_WE_BUILD_HERO.kicker}
        title={
          <>
            {HOW_WE_BUILD_HERO.title} <span className="text-highlight">{HOW_WE_BUILD_HERO.titleAccent}</span>
          </>
        }
        description={HOW_WE_BUILD_HERO.lead}
        button1Text={HOW_WE_BUILD_HERO.ctaLabel}
        button1Link={HOW_WE_BUILD_HERO.ctaHref}
        showExploreLink={false}
      />

      {/* ===================================================================
          Section 2 -- Stat strip (dark)
          =================================================================== */}
      <StatsBar stats={[...HOW_WE_BUILD_STATS]} backgroundColor="dark" ariaLabel={HOW_WE_BUILD_STATS_LABEL} />

      {/* ===================================================================
          Section 3 -- Explorer intro and layer explorer
          ===================================================================
          One section, id "explore" (the hero CTA target), named by the intro
          heading. The explorer reads and writes the URL hash for its tabs
          and owns its own spacing.
          =================================================================== */}
      <section
        id={HOW_WE_BUILD_INTRO.sectionId}
        className="how-we-build__explore"
        aria-labelledby={EXPLORE_HEADING_ID}
      >
        <div className="how-we-build__intro">
          <p className="how-we-build__kicker">{HOW_WE_BUILD_INTRO.kicker}</p>
          <h2 id={EXPLORE_HEADING_ID} className="how-we-build__heading">
            {HOW_WE_BUILD_INTRO.heading}
          </h2>
          <p className="how-we-build__intro-text">{HOW_WE_BUILD_INTRO.text}</p>
        </div>

        <LayerExplorer
          parts={HOW_WE_BUILD_PARTS}
          stickyTopOffset={STICKY_TOP_OFFSET}
          onTabChange={trackTabView}
          onLayerView={trackLayerView}
          onReachedEnd={trackReachedEnd}
        />
      </section>

      {/* ===================================================================
          Section 4 -- Questions to ask any builder
          =================================================================== */}
      <BuilderChecklist
        id={HOW_WE_BUILD_CHECKLIST_COPY.sectionId}
        kicker={HOW_WE_BUILD_CHECKLIST_COPY.kicker}
        heading={HOW_WE_BUILD_CHECKLIST_COPY.heading}
        intro={HOW_WE_BUILD_CHECKLIST_COPY.intro}
        rows={BUILDER_CHECKLIST}
        columnLabels={HOW_WE_BUILD_CHECKLIST_COPY.columnLabels}
        labels={{
          copy: HOW_WE_BUILD_CHECKLIST_COPY.copyLabel,
          copied: HOW_WE_BUILD_CHECKLIST_COPY.copiedLabel,
        }}
        onCopy={trackChecklistCopy}
      />

      {/* ===================================================================
          Section 5 -- Size picker and quote (dark)
          ===================================================================
          The picker reports each size pick (size_pick) and the quote request;
          the page records quote_click and opens the enquiry
          form. Prices are formatted with the configurator's euro formatter.
          =================================================================== */}
      <SizeQuotePicker
        id={HOW_WE_BUILD_QUOTE_COPY.sectionId}
        kicker={HOW_WE_BUILD_QUOTE_COPY.kicker}
        heading={HOW_WE_BUILD_QUOTE_COPY.heading}
        copy={HOW_WE_BUILD_QUOTE_COPY.copy}
        phone={HOW_WE_BUILD_QUOTE_COPY.phone}
        groupLabel={HOW_WE_BUILD_QUOTE_COPY.groupLabel}
        sizes={quoteSizes}
        defaultSizeId={DEFAULT_QUOTE_SIZE_ID}
        formatPrice={formatPriceCents}
        ctaLabel={HOW_WE_BUILD_QUOTE_COPY.ctaLabel}
        labels={{ summary: HOW_WE_BUILD_QUOTE_COPY.summaryLabel }}
        onSizePick={trackSizePick}
        onQuoteRequest={handleQuoteRequest}
      />

      {/* ===================================================================
          Modal -- Quick enquiry form
          ===================================================================
          `initialValues` is applied each time the form opens (T05B), so a
          second quote request with another size shows the new size.
          =================================================================== */}
      <EnquiryFormModal
        isOpen={isEnquiryOpen}
        onClose={handleEnquiryClose}
        onSubmit={handleEnquirySubmit}
        initialValues={{ roomSize: enquiryRoomSize }}
      />
    </div>
  );
};

export default HowWeBuild;
