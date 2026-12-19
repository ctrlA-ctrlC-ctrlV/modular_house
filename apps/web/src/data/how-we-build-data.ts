/**
 * How We Build Page -- Explorer and Section Content
 * =============================================================================
 *
 * PURPOSE:
 * All copy and drawing references for the /how-we-build page apart from the
 * builder checklist: the three explorer parts (foundation, wall, roof) with
 * their layers, the hero copy, the stat strip and the explorer intro.
 *
 * LAYOUT OF THIS FILE:
 * 1. Drawing sizes and the illustration factory.
 * 2. Layers of each part, in canvas reading order.
 * 3. HOW_WE_BUILD_PARTS, the explorer data passed to LayerExplorer.
 * 4. Section copy: hero, stats, explorer intro, checklist and quote.
 * 5. Hero photograph sources.
 *
 * ARCHITECTURE:
 * The page passes this data to generic @modular-house/ui components through
 * props; the components never import it. The builder checklist lives in
 * how-we-build-checklist.ts, which must stay free of the UI package because
 * routes-metadata.ts builds the FAQPage schema from it
 * (specs/014-info-page/implementation-script.md, section "Decisions already
 * made", item 2). Sizes and prices are not stored here: they are derived from
 * the product catalogue (specs/014-info-page/plan.md, section "1. Data
 * Model", "Sizes and prices are not duplicated").
 *
 * COPY RULES:
 * - Layer text is copied word for word from
 *   specs/014-info-page/design/canvas/content.js, including its apostrophes
 *   and dashes. Canvas part keys are mapped, not copied: `floor` becomes
 *   `foundation` and `walls` becomes `wall`; layer ids keep the canvas form
 *   `<canvas part>-<id>` (specs/014-info-page/design/README.md, section
 *   "Mapping `content.js` to the data model";
 *   specs/014-info-page/implementation-script.md, section "Decisions already
 *   made", item 8).
 * - Section copy comes from specs/014-info-page/design/README.md, section
 *   "Page copy outside `content.js`".
 * - The canvas copy is marked draft; every figure must be confirmed before
 *   launch (specs/014-info-page/plan.md, section "8. Open Before Launch").
 *
 * EXTENSION POINTS:
 * - A new layer is a new entry in its part's list; numbering, progress and
 *   deep links are derived from `marker` and `id`.
 * - A new finish choice is two layers sharing a numeric marker (for example
 *   '10A' and '10B') and an `optionGroup`.
 * - A new part is a new BuildPart entry in HOW_WE_BUILD_PARTS.
 *
 * =============================================================================
 */

import type { BuildLayer, BuildPart, KnownBuildPartId, LayerIllustration, StatItem } from '@modular-house/ui';
import type {
  HowWeBuildChecklistCopy,
  HowWeBuildHeroCopy,
  HowWeBuildHeroImage,
  HowWeBuildIntroCopy,
  HowWeBuildPhone,
  HowWeBuildQuoteCopy,
} from '../types/how-we-build';

/* =============================================================================
   SECTION 1: DRAWINGS
   ============================================================================= */

/** Intrinsic size of a drawing, reserved by the panel before the file loads. */
interface DrawingSize {
  /** Width in CSS pixels. */
  width: number;
  /** Height in CSS pixels. */
  height: number;
}

/**
 * Foundation drawings: raster exports with the callout baked in, resized from
 * the 1920x1080 sources by `pnpm --filter @modular-house/web export:drawings`
 * (apps/web/scripts/export-layer-drawings.ts) to 640x360 (1x, the `src`) and
 * 1280x720 (2x), each as WebP and AVIF.
 */
const FOUNDATION_DRAWING: DrawingSize = { width: 640, height: 360 };

/** Roof drawings: SVG, `viewBox="-22 -359 546 546"` for all seven. */
const ROOF_DRAWING: DrawingSize = { width: 546, height: 546 };

/** Wall drawings with the cladding finish: SVG, `viewBox="-22 -458 539 598"`. */
const WALL_DRAWING_CLADDING: DrawingSize = { width: 539, height: 598 };

/** Wall drawings with the render finish and mesh: SVG, `viewBox="-22 -452 529 592"`. */
const WALL_DRAWING_RENDER: DrawingSize = { width: 529, height: 592 };

/** Wall drawings with the internal wall panel: SVG, `viewBox="-22 -459 541 599"`. */
const WALL_DRAWING_PANEL: DrawingSize = { width: 541, height: 599 };

/** Root URL of the exported drawings under apps/web/public. */
const DRAWING_ROOT = '/resource/how-we-build';

/** File format of each part's drawings: WebP for the foundation, SVG otherwise. */
const DRAWING_FORMAT: Readonly<Record<KnownBuildPartId, 'webp' | 'svg'>> = {
  foundation: 'webp',
  wall: 'svg',
  roof: 'svg',
};

/**
 * Drawing variant. 'option-markers' selects the `-ab` drawing, which labels
 * the A/B finish options (1A/1B, 2A/2B, 9A/9B) instead of a single number.
 */
type DrawingVariant = 'option-markers';

/** Pixel density multiplier of the high-resolution raster variant. */
const RASTER_HIGH_DENSITY = 2;

/**
 * Builds the illustration descriptor of one layer.
 *
 * - `src` is `/resource/how-we-build/<part id>/<layer id>[-ab].<webp | svg>`.
 * - Raster (WebP) drawings also get a `srcSet` of the 1x file and the
 *   `@2x` file with width descriptors; AVIF files with the same names sit
 *   beside them. Vector (SVG) drawings scale without a `srcSet`.
 * - `alt` follows the canvas rule
 *   "<name> highlighted in the <foundation | wall | roof> build-up"; the part
 *   id doubles as that word.
 *
 * @param partId - Part the layer belongs to.
 * @param layerId - Layer id, also the drawing file name.
 * @param layerName - Layer display name, used in the alt text.
 * @param size - Intrinsic size of the drawing.
 * @param variant - Set for A/B option layers to use the `-ab` drawing.
 */
function createIllustration(
  partId: KnownBuildPartId,
  layerId: string,
  layerName: string,
  size: DrawingSize,
  variant?: DrawingVariant,
): LayerIllustration {
  const suffix = variant === 'option-markers' ? '-ab' : '';
  const format = DRAWING_FORMAT[partId];
  const stem = `${DRAWING_ROOT}/${partId}/${layerId}${suffix}`;
  const illustration: LayerIllustration = {
    src: `${stem}.${format}`,
    width: size.width,
    height: size.height,
    alt: `${layerName} highlighted in the ${partId} build-up`,
  };
  if (format === 'svg') {
    return illustration;
  }
  return {
    ...illustration,
    srcSet: `${stem}.${format} ${size.width}w, ${stem}@${RASTER_HIGH_DENSITY}x.${format} ${size.width * RASTER_HIGH_DENSITY}w`,
  };
}

/* =============================================================================
   SECTION 2: LAYERS
   ============================================================================= */

/** Foundation layers, from the floor surface down to the ground; markers 1 to 8. */
const FOUNDATION_LAYERS: ReadonlyArray<BuildLayer> = [
  {
    id: 'floor-block',
    marker: '1',
    name: 'Thermal blocks',
    thicknessMm: 150,
    whatItIs: 'Insulating blocks around the edge of the floor, where it meets the walls.',
    whyItMatters: 'The edge of a floor is where heat usually escapes. These blocks close that gap.',
    questionToAsk: 'Ask how the edges of the floor are insulated, not only the middle.',
    illustration: createIllustration('foundation', 'floor-block', 'Thermal blocks', FOUNDATION_DRAWING),
  },
  {
    id: 'floor-screed',
    marker: '2',
    name: 'Screed',
    thicknessMm: 50,
    whatItIs: 'A smooth, level layer of sand and cement laid over the insulation.',
    whyItMatters: 'It gives a flat, solid base for any floor finish, from tiles to wood to carpet.',
    questionToAsk: 'Ask what the floor finish sits on. Lightweight floors can feel bouncy or hollow underfoot.',
    illustration: createIllustration('foundation', 'floor-screed', 'Screed', FOUNDATION_DRAWING),
  },
  {
    id: 'floor-feps',
    marker: '3',
    name: 'EPS insulation',
    thicknessMm: 100,
    whatItIs: 'Rigid insulation boards under the screed.',
    whyItMatters: 'They stop the cold of the ground coming up through the floor, so the room stays warm underfoot.',
    questionToAsk: 'Ask how much insulation is under the floor. Some builds have little or none.',
    illustration: createIllustration('foundation', 'floor-feps', 'EPS insulation', FOUNDATION_DRAWING),
  },
  {
    id: 'floor-conc',
    marker: '4',
    name: 'Concrete slab',
    tag: 'Foundation',
    whatItIs: 'A solid concrete base, cast on site, that carries the whole building.',
    whyItMatters: "A permanent, level foundation that won't rot or shift.",
    questionToAsk: 'Ask what the building sits on. Some garden rooms sit on ground screws or timber bearers instead of a slab.',
    illustration: createIllustration('foundation', 'floor-conc', 'Concrete slab', FOUNDATION_DRAWING),
  },
  {
    id: 'floor-dpm',
    marker: '5',
    name: 'Damp-proof membrane',
    tag: 'Damp barrier',
    whatItIs: 'A heavy-duty sheet laid across the whole floor.',
    whyItMatters: 'It stops moisture in the ground rising into the room, keeping it dry and free of mould.',
    questionToAsk: 'Ask whether there is a damp-proof membrane under the floor.',
    illustration: createIllustration('foundation', 'floor-dpm', 'Damp-proof membrane', FOUNDATION_DRAWING),
  },
  {
    id: 'floor-sand',
    marker: '6',
    name: 'Sand blinding',
    thicknessMm: 50,
    whatItIs: 'A layer of fine sand spread over the stone base.',
    whyItMatters: 'It covers sharp stones and gives the slab a smooth, level bed.',
    questionToAsk: 'Ask how the ground is prepared before the base goes in.',
    illustration: createIllustration('foundation', 'floor-sand', 'Sand blinding', FOUNDATION_DRAWING),
  },
  {
    id: 'floor-core',
    marker: '7',
    name: 'Hardcore',
    tag: 'Clause 804 stone',
    whatItIs: 'A compacted layer of crushed stone, graded to the Clause 804 specification used under roads.',
    whyItMatters: "It spreads the building's weight evenly over the ground and drains well, so the slab stays stable.",
    questionToAsk: 'Ask what goes under the slab, and to what specification.',
    illustration: createIllustration('foundation', 'floor-core', 'Hardcore', FOUNDATION_DRAWING),
  },
  {
    id: 'floor-earth',
    marker: '8',
    name: 'Prepared ground',
    tag: 'Ground',
    whatItIs: 'The ground beneath, prepared before the base goes in.',
    whyItMatters: 'Getting this right first means a level, stable building for decades.',
    questionToAsk: 'Ask who prepares the ground and whether it is included in the price.',
    illustration: createIllustration('foundation', 'floor-earth', 'Prepared ground', FOUNDATION_DRAWING),
  },
];

/**
 * Wall layers, from the outside of the wall to the inside: 12 layers in 9
 * positions. Positions 1 and 2 offer cladding (1A, with battens 2A) or render
 * (1B, with mesh 2B); position 9 offers plasterboard (9A) or an internal wall
 * panel (9B). Positions 3 to 8 are the shared core.
 */
const WALL_LAYERS: ReadonlyArray<BuildLayer> = [
  {
    id: 'walls-clad',
    marker: '1A',
    name: 'Composite cladding',
    tag: 'Outer finish',
    whatItIs: 'Durable composite boards with a grooved finish, fixed to battens over the insulation.',
    whyItMatters: "Composite doesn't need staining or oiling like timber, and it won't rot or splinter.",
    questionToAsk: 'Softwood cladding looks great on day one but needs regular treatment to stay that way. Ask what upkeep the cladding needs.',
    illustration: createIllustration('wall', 'walls-clad', 'Composite cladding', WALL_DRAWING_CLADDING, 'option-markers'),
    optionGroup: { groupId: 'wall-outer-finish', chip: 'choose 1A or 1B' },
  },
  {
    id: 'walls-render',
    marker: '1B',
    name: 'Render finish',
    tag: 'Outer finish',
    whatItIs: 'The hard-wearing outer coat you see from the garden, applied in coats over the mesh and insulation for a smooth, seamless finish.',
    whyItMatters: 'It is the first line of defence against Irish weather and seals the insulation behind it.',
    questionToAsk: 'Ask what the render is applied to. Render on insulation with a reinforcing mesh is far less likely to crack than render applied straight onto board.',
    illustration: createIllustration('wall', 'walls-render', 'Render finish', WALL_DRAWING_RENDER, 'option-markers'),
    optionGroup: { groupId: 'wall-outer-finish', chip: 'choose 1A or 1B' },
  },
  {
    id: 'walls-batten',
    marker: '2A',
    name: 'Pre-treated wooden battens',
    tag: 'Ventilated gap',
    whatItIs: 'Treated timber strips that hold the cladding a short distance off the wall.',
    whyItMatters: 'The air gap they create lets any water that gets behind the cladding drain away and dry out, instead of sitting against the wall.',
    questionToAsk: 'Ask whether there is a ventilated gap behind the cladding. Cladding fixed tight to the wall can trap moisture.',
    illustration: createIllustration('wall', 'walls-batten', 'Pre-treated wooden battens', WALL_DRAWING_CLADDING, 'option-markers'),
    optionGroup: { groupId: 'wall-finish-backing', chip: 'goes with 1A' },
  },
  {
    id: 'walls-mesh',
    marker: '2B',
    name: 'Reinforcing mesh',
    tag: 'In the base coat',
    whatItIs: 'A fibre mesh bedded into the base coat of render, doing the job steel does in reinforced concrete.',
    whyItMatters: "It holds the render together as the building moves with the seasons, so hairline cracks don't open up.",
    questionToAsk: 'Ask whether the render is reinforced. Without a mesh, cracking is much more common.',
    illustration: createIllustration('wall', 'walls-mesh', 'Reinforcing mesh', WALL_DRAWING_RENDER, 'option-markers'),
    optionGroup: { groupId: 'wall-finish-backing', chip: 'goes with 1B' },
  },
  {
    id: 'walls-eps',
    marker: '3',
    name: 'EPS insulation',
    thicknessMm: 100,
    whatItIs: 'A continuous layer of rigid insulation wrapped around the outside of the frame.',
    whyItMatters: 'Because it sits outside the steel, it covers the whole frame. That stops cold spots and condensation where the studs are, and keeps the room warm for less.',
    questionToAsk: 'Ask whether any insulation runs outside the frame. Insulation only between the studs leaves the frame itself as a path for heat to escape.',
    illustration: createIllustration('wall', 'walls-eps', 'EPS insulation', WALL_DRAWING_CLADDING),
  },
  {
    id: 'walls-mem',
    marker: '4',
    name: 'Breather membrane',
    tag: 'Weather layer',
    whatItIs: 'A thin sheet that is waterproof from the outside but lets water vapour escape from the inside.',
    whyItMatters: 'Like a good rain jacket, it keeps wind-driven rain off the structure while letting the wall breathe, so the boards and frame stay dry.',
    questionToAsk: 'Ask whether there is a breather membrane. Without one, any water that gets past the outer finish reaches the structure.',
    illustration: createIllustration('wall', 'walls-mem', 'Breather membrane', WALL_DRAWING_CLADDING),
  },
  {
    id: 'walls-osb1',
    marker: '5',
    name: 'OSB3 board',
    thicknessMm: 11,
    whatItIs: 'A structural board fixed to the outside of the steel frame. OSB3 is the grade made for humid conditions.',
    whyItMatters: 'It braces the frame, makes the walls rigid and gives the outer layers a solid, flat base.',
    questionToAsk: 'Ask what grade of board is used. Lower grades are not designed for damp conditions.',
    illustration: createIllustration('wall', 'walls-osb1', 'OSB3 board', WALL_DRAWING_CLADDING),
  },
  {
    id: 'walls-frame',
    marker: '6',
    name: 'Light steel frame',
    thicknessMm: 90,
    whatItIs: 'The skeleton of your building: EN1090 light gauge steel studs, engineered and cut off-site.',
    whyItMatters: "Steel won't rot, warp, shrink or attract insects, and the frame is backed by our 60-year structural warranty.",
    questionToAsk: 'Ask what the frame is made of and how long the structural warranty lasts. Timber frames are sound when kept dry, but they can rot or warp if moisture gets in.',
    illustration: createIllustration('wall', 'walls-frame', 'Light steel frame', WALL_DRAWING_CLADDING),
  },
  {
    id: 'walls-wool',
    marker: '7',
    name: 'Mineral wool insulation',
    thicknessMm: 90,
    whatItIs: 'Insulation that fills the space between the steel studs.',
    whyItMatters: 'It is a second layer of insulation, it soaks up sound so rain and traffic stay outside, and mineral wool is non-combustible.',
    questionToAsk: 'Ask whether the space between the studs is completely filled. Gaps and thin insulation mean cold spots.',
    illustration: createIllustration('wall', 'walls-wool', 'Mineral wool insulation', WALL_DRAWING_CLADDING),
  },
  {
    id: 'walls-osb2',
    marker: '8',
    name: 'OSB3 board',
    thicknessMm: 11,
    whatItIs: 'A second structural board on the inside face of the frame.',
    whyItMatters: 'Boarding both sides makes the wall stiffer and gives you something solid to fix shelves, a TV or cabinets to.',
    questionToAsk: 'Ask what heavy items can be fixed to. With plasterboard alone, they need special fixings or have to find a stud.',
    illustration: createIllustration('wall', 'walls-osb2', 'OSB3 board', WALL_DRAWING_CLADDING),
  },
  {
    id: 'walls-pb',
    marker: '9A',
    name: 'Plasterboard',
    tag: 'Inner finish',
    whatItIs: 'The smooth interior wall, ready for paint.',
    whyItMatters: 'A familiar finish you can decorate any way you like, just like the rest of your home.',
    questionToAsk: 'Ask whether the interior is finished and ready to decorate, or only boarded.',
    illustration: createIllustration('wall', 'walls-pb', 'Plasterboard', WALL_DRAWING_CLADDING, 'option-markers'),
    optionGroup: { groupId: 'wall-inner-finish', chip: 'choose 9A or 9B' },
  },
  {
    id: 'walls-wp',
    marker: '9B',
    name: 'Internal wall panel',
    tag: 'Inner finish',
    whatItIs: 'Pre-finished panels fixed to the inside of the wall.',
    whyItMatters: "No plastering, no drying time and no painting, so the room is ready to use as soon as it's fitted.",
    questionToAsk: 'Ask what the price covers inside. Some quotes cover the shell only and leave the interior to you.',
    illustration: createIllustration('wall', 'walls-wp', 'Internal wall panel', WALL_DRAWING_PANEL, 'option-markers'),
    optionGroup: { groupId: 'wall-inner-finish', chip: 'choose 9A or 9B' },
  },
];

/** Roof layers, from the top of the roof down to the ceiling; markers 1 to 7. */
const ROOF_LAYERS: ReadonlyArray<BuildLayer> = [
  {
    id: 'roof-epdm',
    marker: '1',
    name: 'EPDM rubber membrane',
    tag: 'Waterproofing',
    whatItIs: 'A single, seamless sheet of synthetic rubber covering the whole roof.',
    whyItMatters: 'It stays flexible through frost and summer sun, and there are no joints for water to find.',
    questionToAsk: 'Ask what the roof covering is. Felt roofs have joints and can crack or blister over time.',
    illustration: createIllustration('roof', 'roof-epdm', 'EPDM rubber membrane', ROOF_DRAWING),
  },
  {
    id: 'roof-deck',
    marker: '2',
    name: 'OSB board deck',
    thicknessMm: 18,
    whatItIs: 'A thick structural deck that the rubber membrane is bonded to.',
    whyItMatters: 'It gives the roof a firm, flat surface that carries the load without flexing.',
    questionToAsk: 'Ask how thick the roof deck is. A deck that flexes puts stress on the waterproofing.',
    illustration: createIllustration('roof', 'roof-deck', 'OSB board deck', ROOF_DRAWING),
  },
  {
    id: 'roof-reps',
    marker: '3',
    name: 'EPS insulation',
    thicknessMm: 50,
    whatItIs: 'Rigid insulation laid across the top of the steel frame.',
    whyItMatters: "As in the walls, this continuous layer covers the steel so heat can't escape through the joists.",
    questionToAsk: 'Ask whether any roof insulation runs over the joists, not only between them.',
    illustration: createIllustration('roof', 'roof-reps', 'EPS insulation', ROOF_DRAWING),
  },
  {
    id: 'roof-rframe',
    marker: '4',
    name: 'Light gauge steel frame',
    tag: 'Roof structure',
    whatItIs: 'Steel roof joists that carry the roof and span the room.',
    whyItMatters: 'Strong, straight and rot-proof, so the ceiling stays flat and the roof stays true.',
    questionToAsk: 'Ask what the roof joists are made of. Timber joists can twist or sag if they get damp.',
    illustration: createIllustration('roof', 'roof-rframe', 'Light gauge steel frame', ROOF_DRAWING),
  },
  {
    id: 'roof-rock',
    marker: '5',
    name: 'Rockwool insulation',
    thicknessMm: 300,
    whatItIs: 'A deep layer of stone wool filling the roof between the joists.',
    whyItMatters: 'Heat rises, so the roof is where we put the most insulation. It also deadens the sound of rain.',
    questionToAsk: 'Ask exactly how much insulation is in the roof.',
    illustration: createIllustration('roof', 'roof-rock', 'Rockwool insulation', ROOF_DRAWING),
  },
  {
    id: 'roof-rosb',
    marker: '6',
    name: 'OSB board',
    thicknessMm: 11,
    whatItIs: 'A board fixed to the underside of the frame.',
    whyItMatters: 'It stiffens the ceiling and gives a solid fixing for lights and fittings.',
    questionToAsk: 'Ask what ceiling lights and fittings will be fixed into.',
    illustration: createIllustration('roof', 'roof-rosb', 'OSB board', ROOF_DRAWING),
  },
  {
    id: 'roof-rpb',
    marker: '7',
    name: 'Plasterboard ceiling',
    thicknessMm: 12,
    whatItIs: 'The smooth ceiling inside your room.',
    whyItMatters: 'A clean finish, ready to paint like any room in your home.',
    questionToAsk: 'Ask whether the ceiling is finished and ready to decorate.',
    illustration: createIllustration('roof', 'roof-rpb', 'Plasterboard ceiling', ROOF_DRAWING),
  },
];

/* =============================================================================
   SECTION 3: EXPLORER PARTS
   ============================================================================= */

/**
 * Parts of the layer explorer, in tab order. Each `id` is also the URL hash of
 * its tab. The wall summary is the explorer's 212mm sentence, not the
 * canvas `tabs.walls.sum` value (specs/014-info-page/design/README.md,
 * section "Part ids").
 */
export const HOW_WE_BUILD_PARTS: ReadonlyArray<BuildPart> = [
  {
    id: 'foundation',
    tabLabel: 'Foundation',
    title: 'The foundation',
    lead: 'From the floor surface down to the ground.',
    summary: '100mm of insulation and a damp-proof membrane on a concrete base.',
    layers: FOUNDATION_LAYERS,
  },
  {
    id: 'wall',
    tabLabel: 'Wall',
    title: 'The walls',
    lead: 'From the outside of the wall to the inside.',
    summary: '212mm of structure and insulation before finishes — 190mm of it is insulation.',
    layers: WALL_LAYERS,
  },
  {
    id: 'roof',
    tabLabel: 'Roof',
    title: 'The roof',
    lead: 'From the top of the roof down to your ceiling.',
    summary: '350mm of insulation under a one-piece rubber roof.',
    layers: ROOF_LAYERS,
  },
];

/* =============================================================================
   SECTION 4: SECTION COPY
   ============================================================================= */

/** Hero copy: overlay variant, 620px tall, call to action to the explorer intro. */
export const HOW_WE_BUILD_HERO: HowWeBuildHeroCopy = {
  kicker: 'How we build',
  title: 'What’s inside every Modular House,',
  titleAccent: 'layer by layer',
  lead: 'Every garden room and extension we build has the same engineered steel structure underneath. Scroll down to see each layer and what it does for you.',
  ctaLabel: 'See What’s Inside',
  ctaHref: '#explore',
  imageAlt: 'Steel frame going up on site',
};

/** Stat strip (dark tone): insulation totals and the structural warranty. */
export const HOW_WE_BUILD_STATS: ReadonlyArray<StatItem> = [
  { id: 'wall-insulation', value: '190mm', label: 'Insulation in every wall' },
  { id: 'roof-insulation', value: '350mm', label: 'Insulation in the roof' },
  { id: 'floor-insulation', value: '100mm', label: 'Insulation under the floor' },
  { id: 'structural-warranty', value: '60 yr', label: 'Structural warranty' },
];

/** Accessible name of the stat strip, which has no visible heading. */
export const HOW_WE_BUILD_STATS_LABEL = 'Key figures';

/** Intro above the explorer; its section id is the hero call-to-action target. */
export const HOW_WE_BUILD_INTRO: HowWeBuildIntroCopy = {
  sectionId: 'explore',
  kicker: 'Inside the structure',
  heading: 'What’s inside, layer by layer',
  text: 'Choose the foundation, the walls or the roof. Then scroll down to read about each layer — the picture shows which one you are reading, and the numbers match.',
};

/**
 * Builder checklist section copy. The rows are BUILDER_CHECKLIST
 * (how-we-build-checklist.ts); the canvas note "Draft wording for review ..."
 * is a design note and is not shipped.
 */
export const HOW_WE_BUILD_CHECKLIST_COPY: HowWeBuildChecklistCopy = {
  sectionId: 'checklist',
  kicker: 'Compare before you buy',
  heading: 'Questions to ask any builder',
  intro: 'Garden room quotes can look alike on paper. These questions show what’s really inside the walls. Here’s how we answer each one.',
  copyLabel: 'Copy the Checklist',
  copiedLabel: 'Copied to clipboard',
  columnLabels: {
    question: 'Ask any builder',
    ourAnswer: 'Our answer',
    whyItMatters: 'Why it matters',
  },
};

/**
 * Builds a phone link from a number as displayed: the `tel:` target is the
 * display text without spaces, so the number is written once. Writing it once
 * also keeps the digit groups short, which the "no price literal" guard of
 * src/data/__tests__/how-we-build-sizes.test.ts relies on.
 *
 * @param display - Number as shown, e.g. '+353 83 028 0000'.
 */
function toPhoneLink(display: string): HowWeBuildPhone {
  return { display, href: `tel:${display.replace(/\s+/g, '')}` };
}

/**
 * Quote section copy (dark). `copy` stops before the phone number:
 * SizeQuotePicker appends the phone link and the closing full stop, giving the
 * README sentence "... Call us on +353 83 028 0000.". The number is the one
 * published in the LocalBusiness schema of routes-metadata.ts.
 */
export const HOW_WE_BUILD_QUOTE_COPY: HowWeBuildQuoteCopy = {
  sectionId: 'quote',
  kicker: 'Ready when you are',
  heading: 'Pick a size and we’ll send you a free quote',
  copy: 'Every size is built the same way, with all the layers above. Prefer to talk it through? Call us on',
  phone: toPhoneLink('+353 83 028 0000'),
  groupLabel: 'Garden room size',
  summaryLabel: 'Your quote request',
  ctaLabel: 'Get a Free Quote',
};

/* =============================================================================
   SECTION 5: HERO PHOTOGRAPH
   ============================================================================= */

/** Folder of the exported hero files under apps/web/public. */
const HERO_IMAGE_DIR = '/resource/how-we-build/hero';

/**
 * Hero photograph sources, written by `pnpm --filter @modular-house/web
 * export:hero` (scripts/export-hero-image.ts) from
 * specs/014-info-page/design/hero/info_page_hero.jpeg. The source is cropped to
 * 2:1 from its left edge (2560x1280) so the frame and workers stay on the right
 * half, then exported at the desktop width and at a phone width. The hero is
 * full-bleed, so the browser's default `sizes` of 100vw selects the candidate.
 */
export const HOW_WE_BUILD_HERO_IMAGE: HowWeBuildHeroImage = {
  src: `${HERO_IMAGE_DIR}/how-we-build-hero-2560.jpg`,
  width: 2560,
  height: 1280,
  srcSetAvif: `${HERO_IMAGE_DIR}/how-we-build-hero-2560.avif 2560w, ${HERO_IMAGE_DIR}/how-we-build-hero-1280.avif 1280w`,
  srcSetWebP: `${HERO_IMAGE_DIR}/how-we-build-hero-2560.webp 2560w, ${HERO_IMAGE_DIR}/how-we-build-hero-1280.webp 1280w`,
};
