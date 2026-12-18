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
