/**
 * How We Build Page -- Page-Level Types
 * =============================================================================
 *
 * PURPOSE:
 * Types for the /how-we-build page copy that is not part of the layer
 * explorer: the builder checklist row, the hero copy and the explorer intro
 * copy.
 *
 * CONSTRAINTS:
 * - No imports from @modular-house/ui and no React imports. The checklist
 *   types are read by routes-metadata.ts (FAQPage schema), which the build
 *   scripts type-check through tsconfig.node.json, where the UI package
 *   cannot be resolved before it is built.
 * - The explorer types (BuildPart, BuildLayer, LayerOptionGroup,
 *   LayerIllustration) are owned by the UI package
 *   (packages/ui/src/components/LayerExplorer/layer-explorer.types.ts) and are
 *   not repeated here.
 *
 * EXTENSION POINTS:
 * - A new checklist column is a new optional member of BuilderChecklistRow,
 *   so existing rows stay valid.
 * - Copy for further page sections is added as new interfaces here, keeping
 *   all page-level copy types free of the UI package.
 * - A new quote size field is added to QuoteSize and filled from the product
 *   in selectQuoteSizes(); no size data is stored with the page.
 *
 * SOURCES:
 * - specs/014-info-page/implementation-script.md, section "Decisions already
 *   made", items 1 and 2; section "Worklist", task T03.
 * - specs/014-info-page/design/README.md, section "Page copy outside
 *   `content.js`" (Hero, Explorer intro).
 *
 * =============================================================================
 */

/* =============================================================================
   SECTION 1: BUILDER CHECKLIST
   ============================================================================= */

/**
 * One row of the "Questions to ask any builder" table. The question and
 * answer also become one FAQPage entry in the page's structured data.
 */
export interface BuilderChecklistRow {
  /** Stable slug, unique within the checklist, e.g. 'frame-material'. */
  id: string;
  /** Question a buyer can put to any builder (first column). */
  question: string;
  /** How Modular House answers that question (second column). */
  ourAnswer: string;
  /** Why the answer matters to the buyer (third column). */
  whyItMatters: string;
}

/* =============================================================================
   SECTION 2: PAGE COPY
   ============================================================================= */

/** Copy of the hero section at the top of the page. */
export interface HowWeBuildHeroCopy {
  /** Short label above the title, e.g. 'How we build'. */
  kicker: string;
  /** First part of the title, shown in the title colour. */
  title: string;
  /** Final part of the title, shown in the accent colour. */
  titleAccent: string;
  /** Lead sentence below the title. */
  lead: string;
  /** Label of the call-to-action link. */
  ctaLabel: string;
  /** Target of the call-to-action link, an in-page anchor such as '#explore'. */
  ctaHref: string;
  /** Alternative text of the hero photograph. */
  imageAlt: string;
}

/**
 * Responsive sources of the hero photograph. The URLs map onto the
 * `backgroundImage`, `backgroundImageWebP` and `backgroundImageAvif` props of
 * `HeroWithSideText` (specs/014-info-page/T16-hero-choice/change-log.md,
 * section "Decision: `HeroWithSideText`").
 * Every file is a 2:1 crop of the supplied photograph, under 300KB
 * (specs/014-info-page/plan.md, section "2. Assets").
 */
export interface HowWeBuildHeroImage {
  /** JPEG fallback for browsers without AVIF or WebP support (largest width). */
  src: string;
  /** Intrinsic width of `src` in pixels. */
  width: number;
  /** Intrinsic height of `src` in pixels. */
  height: number;
  /** WebP `srcset` with width descriptors, desktop and phone widths. */
  srcSetWebP: string;
  /** AVIF `srcset` with width descriptors, desktop and phone widths. */
  srcSetAvif: string;
}

/** Copy of the introduction placed directly above the layer explorer. */
export interface HowWeBuildIntroCopy {
  /** Id of the intro section, the target of the hero call to action. */
  sectionId: string;
  /** Short label above the heading. */
  kicker: string;
  /** Section heading. */
  heading: string;
  /** Introductory paragraph explaining how to use the explorer. */
  text: string;
}

/* =============================================================================
   SECTION 3: QUOTE SIZES
   ============================================================================= */

/**
 * One size offered by the quote picker. Every field is derived from the
 * product catalogue by `selectQuoteSizes()` (src/data/how-we-build-sizes.ts);
 * sizes and prices are never typed into page data
 * (specs/014-info-page/plan.md, section "1. Data Model", "Sizes and prices are
 * not duplicated").
 */
export interface QuoteSize {
  /** Product slug, e.g. 'studio-25'; also the id of the size button. */
  id: string;
  /** Product display name, e.g. 'The Studio'. */
  name: string;
  /** Internal floor area in square metres. */
  areaM2: number;
  /** Base price in euro cents including VAT, as listed in the catalogue. */
  priceCents: number;
  /** Whether the catalogue marks the product as in stock; false when unset. */
  inStock: boolean;
}
