/**
 * Layer Explorer Types
 * =============================================================================
 *
 * PURPOSE:
 * Shared data contracts for the layer explorer family of components
 * (`LayerExplorer`, `LayerTabs`, `LayerPanel`, `LayerCard`) and their hooks.
 * A page describes a building as an ordered list of parts (tabs), each part as
 * an ordered list of construction layers, and each layer as copy plus one
 * highlight drawing.
 *
 * OWNERSHIP:
 * The interfaces live in the UI package rather than in `apps/web` because the
 * UI package cannot import from an application. Pages import them from
 * `@modular-house/ui` and supply data through props
 * (specs/014-info-page/implementation-script.md, section "Decisions already
 * made", item 1).
 *
 * EXTENSION POINTS:
 * - A new part (for example "Windows and doors") is a new `BuildPart` entry;
 *   `BuildPartId` accepts any string while keeping autocomplete for the
 *   known ids.
 * - A new finish choice is a pair of layers sharing a numeric marker and an
 *   `optionGroup`.
 * - A new drawing format needs only a different `LayerIllustration.src`.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "1. Data Model";
 * specs/014-info-page/implementation-script.md, section "Decisions already
 * made", items 1, 3 and 4.
 *
 * =============================================================================
 */

/* =============================================================================
   SECTION 1: IDENTIFIERS
   ============================================================================= */

/** Part ids used by the How We Build page; also the URL hash of each tab. */
export type KnownBuildPartId = 'foundation' | 'wall' | 'roof';

/**
 * Id of one explorer part. The intersection `string & {}` keeps the known ids
 * visible to editor autocomplete; a bare `| string` would collapse the union
 * to `string` (specs/014-info-page/implementation-script.md, "Decisions already made", item 4).
 */
export type BuildPartId = KnownBuildPartId | (string & {});

/* =============================================================================
   SECTION 2: DRAWINGS AND OPTIONS
   ============================================================================= */

/**
 * Descriptor of the drawing shown for a layer. Components render it without
 * knowing the file format: raster sources supply `srcSet`, vector sources
 * supply only `src`.
 */
export interface LayerIllustration {
  /** URL of the drawing, used as the `<img>` source and the fallback. */
  src: string;
  /** Optional responsive candidates in `srcset` syntax, for raster drawings. */
  srcSet?: string;
  /** Intrinsic width in CSS pixels, reserved before the file loads. */
  width: number;
  /** Intrinsic height in CSS pixels, reserved before the file loads. */
  height: number;
  /** Alternative text describing the highlighted layer. */
  alt: string;
}

/**
 * Marks a layer as one of a set of mutually exclusive finish options. Members
 * of a group share the numeric part of their marker and one progress segment.
 */
export interface LayerOptionGroup {
  /** Stable id shared by every member of the group, e.g. 'wall-outer-finish'. */
  groupId: string;
  /** Short note shown on the layer's chip, e.g. 'choose 1A or 1B'. */
  chip: string;
}

/* =============================================================================
   SECTION 3: LAYERS AND PARTS
   ============================================================================= */

/** A single construction layer as presented in the explorer list and on the drawing. */
export interface BuildLayer {
  /** Stable slug, also the DOM id and deep-link hash, e.g. 'walls-frame'. */
  id: string;
  /** Label shared by the list and the drawing: '4', '1A', '9B'. */
  marker: string;
  /** Display name, e.g. 'Light steel frame'. */
  name: string;
  /** Thickness in millimetres, shown as '90mm'. Mutually exclusive with `tag`. */
  thicknessMm?: number;
  /** Short descriptor shown when no thickness applies, e.g. 'Weather layer'. */
  tag?: string;
  /** Answer to "What it is". */
  whatItIs: string;
  /** Answer to "Why it matters to you". */
  whyItMatters: string;
  /** Answer to "Question to ask any builder". */
  questionToAsk: string;
  /** Drawing with this layer highlighted. */
  illustration: LayerIllustration;
  /** Present only for layers that are one of an A/B finish choice. */
  optionGroup?: LayerOptionGroup;
}

/**
 * One tab of the explorer. The "Part 1 of 3" label is not stored: it is
 * derived from the part's position by `formatPartLabel`
 * (specs/014-info-page/implementation-script.md, "Decisions already made", item 3).
 */
export interface BuildPart {
  /** Part id, also the URL hash of the tab. */
  id: BuildPartId;
  /** One-word tab label, e.g. 'Foundation'. */
  tabLabel: string;
  /** Panel heading, e.g. 'The foundation'. */
  title: string;
  /** Reading direction sentence, e.g. 'From the floor surface down to the ground.' */
  lead: string;
  /** Summary sentence shown after the lead, e.g. the part's insulation total. */
  summary: string;
  /** Layers in reading order. */
  layers: ReadonlyArray<BuildLayer>;
}
