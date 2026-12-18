# Design sources: How We Build page

Copied on 2026-12-18 from the design canvas "How we build — page redesign"
(`https://claude.ai/artifact/4dLu8L3QAQCPP7h68xBX8f`, version `1797590937-e45a`). These files are
reference material for `specs/014-info-page/implementation-script.md`. They are not served by the site.
The canvas copy is marked draft: every figure must be confirmed before launch (plan.md, section
"8. Open Before Launch").

## Folder contents

| Path | What it is |
| --- | --- |
| `canvas/content.js` | All explorer copy: parts, layers, checklist, sizes, drawing references. sha256 `30761735…d36d351`, identical to the canvas. |
| `canvas/PicPageD.dc.html`, `PicPageT`, `PicPageM1`, `PicPageM2` | Full page at desktop, tablet and phone. Holds the hero, stats, intro, checklist section and quote section copy. |
| `canvas/PicExplorerD.dc.html`, `PicExplorerT`, `PicExplorerM` | The layer explorer at each size. Its `<script>` block defines numbering, chips, alt text and progress. |
| `canvas/PicState*.dc.html` | Explorer states (Wall on desktop, Roof on tablet, Wall and finishes on phone). |
| `canvas/PicSpec.dc.html` | Handoff spec, sections 01 to 09. `plan.md` is derived from it. |
| `canvas/LayerDrawing.dc.html` | Drawing frame used by the explorer. |
| `canvas/tokens.css` | Design tokens used by the canvas (`title`, `ink-muted`, `accent`, `shadow-overlay` and so on). |
| `drawings/foundation/` | 8 highlight drawings, WebP 1920x1080, callout baked in. Final (PicSpec section 08). |
| `drawings/wall/` | 12 highlight drawings, SVG, plus 6 `-ab` versions with 1A/1B, 2A/2B, 9A/9B markers. Drafts. |
| `drawings/roof/` | 7 highlight drawings, SVG. Drafts. |
| `hero/info_page_hero.jpeg` | Hero photograph supplied by the owner: 2972x1280 JPEG, 3.3MB. |

## Mapping `content.js` to the data model

Data model: `plan.md`, section "1. Data Model".

### Part ids

| Canvas key | `BuildPart.id` (also the URL hash) | `tabLabel` | `title` | `lead` |
| --- | --- | --- | --- | --- |
| `floor` | `foundation` | Foundation | The foundation | From the floor surface down to the ground. |
| `walls` | `wall` | Wall | The walls | From the outside of the wall to the inside. |
| `roof` | `roof` | Roof | The roof | From the top of the roof down to your ceiling. |

The explorer shows `lead` followed by the part summary (`tabs.<key>.sum`). For the wall it uses
"212mm of structure and insulation before finishes — 190mm of it is insulation." (PicExplorerD script).

### Layer fields

| `content.js` | `BuildLayer` |
| --- | --- |
| `<canvas part>-<id>`, e.g. `floor-block`, `walls-frame`, `roof-epdm` | `id` (matches the `highlight` keys and PicSpec section 03 "Deep links") |
| position label, see below | `marker` |
| `name` | `name` |
| `mm` | `thicknessMm` |
| `tag` (only when there is no `mm`) | `tag` |
| `what` | `whatItIs` |
| `why` | `whyItMatters` |
| `watch` | `questionToAsk` |
| `highlight[<id>]`, or `highlightAB[<id>]` when the marker ends in A or B | `illustration` |

### Order and markers

Taken from the `renderVals()` script in `canvas/PicExplorerD.dc.html`.

- **Foundation (8):** `floor` array in order, markers 1 to 8: block, screed, feps, conc, dpm, sand,
  core, earth.
- **Wall (12 layers, 9 positions):**
  1A `clad` and 1B `render` (chip "choose 1A or 1B"); 2A `batten` ("goes with 1A") and 2B `mesh`
  ("goes with 1B"); 3 to 8 the `core` array in order (eps, mem, osb1, frame, wool, osb2);
  9A `pb` and 9B `wp` ("choose 9A or 9B"). Option groups: positions 1, 2 and 9.
- **Roof (7):** `roof` array in order, markers 1 to 7: epdm, deck, reps, rframe, rock, rosb, rpb.

### Display rules from the canvas

- Card chip: `"<mm>mm"`, or the tag when there is no thickness, followed by `" · <option note>"` when
  the layer is an option.
- Heading: `"<marker>. <name>"`. "Now reading" uses the same text.
- Drawing alt text: `"<name> highlighted in the <foundation | wall | roof> build-up"`.
- Progress: one segment per position. Segments from 1 up to the current position are filled, so 1A
  and 1B fill the same amount.
- Tab change resets to layer 1 and scrolls to the top of the list.

## Page copy outside `content.js` (from `canvas/PicPageD.dc.html`)

- **Hero:** variant overlay, height 620. Kicker "How we build". Title "What’s inside every Modular
  House," with accent "layer by layer". Lead "Every garden room and extension we build has the same
  engineered steel structure underneath. Scroll down to see each layer and what it does for you."
  CTA "See What’s Inside" to `#explore`. Image alt "Steel frame going up on site".
- **Header nav:** Home, Garden Room, House Extensions, How We Build (current).
- **Stats (tone dark):** 190mm "Insulation in every wall"; 350mm "Insulation in the roof"; 100mm
  "Insulation under the floor"; 60 yr "Structural warranty".
- **Explorer intro (`id="explore"`):** kicker "Inside the structure"; heading "What’s inside, layer by
  layer"; text "Choose the foundation, the walls or the roof. Then scroll down to read about each layer —
  the picture shows which one you are reading, and the numbers match."
- **Checklist:** kicker "Compare before you buy"; heading "Questions to ask any builder"; intro "Garden
  room quotes can look alike on paper. These questions show what’s really inside the walls. Here’s how
  we answer each one."; button "Copy the Checklist" / "Copied to clipboard"; columns "Ask any builder",
  "Our answer", "Why it matters"; rows from `content.js` `checklist`. The canvas note "Draft wording for
  review ..." is a design note and is not shipped.
- **Quote (`id="quote"`, dark):** kicker "Ready when you are"; heading "Pick a size and we’ll send you a
  free quote"; text "Every size is built the same way, with all the layers above. Prefer to talk it
  through? Call us on +353 83 028 0000."; group label "Garden room size"; button meta "<area>m² · from
  <price>"; summary label "Your quote request"; summary "<name>, <area>m², from <price>."; default size
  The Studio; button "Get a Free Quote".

## Checked against the codebase on 2026-12-18

- `content.js` `sizes` prices equal `basePriceCentsInclVat` in
  `apps/web/src/data/configurator-products.ts` (compact-15, studio-25, living-32, grand-45). The page must
  still read prices from the catalogue (plan.md, section "1. Data Model", "Sizes and prices are not
  duplicated").
- The phone number matches `routes-metadata.ts` (`+353830280000`).
- The canvas button links to `#contact`, and PicSpec section 09 mentions a `size` parameter. The owner
  decided on 2026-12-18 that "Get a Free Quote" opens the quick enquiry form (`EnquiryFormModal`) used on
  `/garden-rooms` and `/house-extensions`, with the picked size filled in. See
  `specs/014-info-page/implementation-script.md`, "Decisions already made" item 7.

## Asset notes for T06 and T16

- Foundation WebPs are about 190 to 215KB each, above the 150KB limit in plan.md section 2: they must be
  recompressed and resized for the reserved box.
- Wall and roof drawings are small SVGs (about 10 to 15KB). `LayerIllustration` accepts any `src`, so they
  can be served as SVG without rasterising (plan.md, "Design Principles", item 1, last bullet).
- The SVGs have a `viewBox` but no `width` or `height`. Roof: `-22 -359 546 546` for all 7. Wall: it
  depends on the finish, `-22 -458 539 598` (cladding), `-22 -452 529 592` (render and mesh) and
  `-22 -459 541 599` (wall panel). The reserved box size must not change when the drawing swaps.
- All 33 drawings were checked against the canvas's sha256 values on 2026-12-18 and match byte for
  byte.
- The hero is 2972x1280 (about 2.3:1). The spec asks for 2880x1440 (2:1). A full-height 2:1 crop gives
  2560x1280, about 1.8x for a 1440px-wide screen. The frame sits centre-right with the workers on the
  right, so a crop from the left edge keeps the subject on the right half.
