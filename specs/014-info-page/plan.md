# Implementation Plan: How We Build Page

**Branch**: `014-info-page` | **Date**: 2026-12-18 | **Route**: `/how-we-build`
**Design source**: Design canvas "How we build — page redesign", page "Tabbed explorer (current)"
(artboards `PicExplorerD/T/M`, `PicState*`, `PicPageD/T/M1/M2`, handoff `PicSpec`; copy in `content.js`).
The three "Archive" pages on the canvas are superseded and are not built.

---

## Summary

Add a new public marketing page, **How we build**, that explains what is inside every Modular House
structure, layer by layer. The centrepiece is a **layer explorer**: three tabs (Foundation, Wall, Roof),
a sticky panel holding a large illustration and a short summary, and a numbered list of layers that
scrolls underneath. The illustration highlights the layer currently being read, and the layer numbers
match the numbered markers on the drawing. The page is written for readers aged 45+ who are not
confident online: large tabs, 18px body text, one interaction (pick a tab), then only scrolling.

Page order: Header, Hero, Stat strip, Explorer intro, Layer explorer, Questions to ask any builder,
Size picker and quote, Footer.

This replaces the planning-permission topic assumed in `fixing_old_bugs/improvement-plan.md` section 4.
The rest of that plan (quote emails, Google prices, planning wording, admin login) is unaffected.

---

## Design Principles

1. **Open-Closed Principle.** Every new component is closed for modification and open for extension
   through data and props:
   - Parts, layers, finish options, checklist rows and sizes live in typed data files. Adding a layer,
     a fourth part (for example "Windows and doors") or a new finish option is a data change only.
   - Components never import page data directly; they receive it as props.
   - Analytics are injected as callbacks (`onTabChange`, `onLayerView`, `onReachedEnd`, ...). The UI
     package has no knowledge of GA4 or `dataLayer`; the page wires callbacks to a tracking adapter.
   - Illustration rendering is resolved through a `LayerIllustration` descriptor (`src`, `width`,
     `height`, `alt`), so raster images today and SVG or new drawings later need no component change.
2. **Reuse before create.** Existing `@modular-house/ui` components are used where the design matches
   (Header, hero, `StatsBar`, footer, `FooterCTA` patterns). New components are generic and named by
   function, not by page, so they can serve future spec pages.
3. **Conventional naming, no emoji** in code, comments, test names or commit messages.
   Components `PascalCase`, hooks `useCamelCase`, data constants `SCREAMING_SNAKE_CASE`,
   CSS classes BEM-style with the component prefix (`layer-explorer__panel`).
4. **Comment standard.** Every file opens with a documentation header (purpose, layout, architecture,
   extension points), matching `routes/HouseExtension.tsx`. Each section, block and non-obvious line
   carries a documentation-style comment written for a graduate-level developer. No conversational,
   first-person or directive phrasing.

---

## 1. Data Model

New file: `apps/web/src/data/how-we-build-data.ts` (page copy) plus
`apps/web/src/types/how-we-build.ts` (types, so the UI package and tests share them through props).

```ts
/** A single construction layer as presented in the explorer list and on the drawing. */
interface BuildLayer {
  id: string;               // stable slug, also the DOM id, e.g. 'walls-frame'
  marker: string;           // label shared by list and drawing: '4', '1A', '9B'
  name: string;             // 'Light steel frame'
  thicknessMm?: number;     // shown as '90mm' when present
  tag?: string;             // shown when no thickness applies, e.g. 'Weather layer'
  whatItIs: string;
  whyItMatters: string;
  questionToAsk: string;
  illustration: LayerIllustration;   // drawing with this layer highlighted
  optionGroup?: LayerOptionGroup;    // present only for A/B finish choices
}

/** Groups mutually exclusive finish options that share one number and one progress segment. */
interface LayerOptionGroup {
  groupId: string;          // 'wall-outer-finish'
  chip: string;             // 'choose 1A or 1B', 'goes with 1A'
}

interface LayerIllustration { src: string; srcSet?: string; width: number; height: number; alt: string; }

/** One tab of the explorer. */
interface BuildPart {
  id: 'foundation' | 'wall' | 'roof' | string;  // also the URL hash
  tabLabel: string;         // 'Foundation'
  title: string;            // 'The foundation'
  lead: string;             // 'From the floor surface down to the ground.'
  partLabel: string;        // 'Part 1 of 3' (derived, not hand-typed)
  layers: BuildLayer[];
}
```

Data rules, enforced by unit tests (section 6):
- Foundation 8 layers, Wall 9 positions (A/B at 1, 2 and 9), Roof 7. Order is the reading order on the
  canvas: Foundation top to ground, Wall outside to inside, Roof top to ceiling.
- `marker` values are unique within a part; both members of an option group share the numeric part.
- Every layer has an illustration whose file exists in `public/`.
- Progress segment count equals the number of distinct numeric markers, not the number of layers.

Other data in the same file: `HOW_WE_BUILD_HERO`, `HOW_WE_BUILD_STATS` (190mm, 350mm, 100mm, 60 yr),
`HOW_WE_BUILD_INTRO`, `BUILDER_CHECKLIST` (9 rows: question, our answer, why it matters).

**Sizes and prices are not duplicated.** The size picker derives name, area, price and contact slug from
`configurator-products.ts` through a small selector (`selectQuoteSizes()`), so the canvas prices
(`content.js`) are never typed into the page. This follows the "build offers from configurator-products"
fix in `improvement-plan.md` section 2.

---

## 2. Assets

- Export the per-layer highlight drawings from the canvas uploads into
  `apps/web/public/resource/how-we-build/{part}/{layer-id}.{avif,webp}`:
  Foundation 8 (1920x1080 WebP, callout baked in), Wall 9 plus the A/B marker versions
  (`highlightAB` set), Roof 7.
- Generate AVIF and WebP at 1x and 2x for the reserved box widths (desktop 8 columns, tablet 5 columns,
  phone full width). Keep every file under 150KB.
- **Hero photograph is not yet supplied** (2880x1440, WebP/AVIF under 300KB, subject on the right).
  Until it arrives, the hero uses an existing steel-frame photograph from `public/resource` and is
  flagged in the launch checklist.
- Preload the next layer's drawing when the current layer changes.

---

## 3. Component Breakdown

### 3.1 Reused (props only, no modification)

| Section | Component | Notes |
| --- | --- | --- |
| Header | `Header` via `apps/web/src/components/Header.tsx` | Transparent over hero. Add nav item "How We Build". |
| Hero | `HeroBoldBottomText` or `HeroWithSideText` | Overlay variant, 620px. Kicker "How we build", title with accent "layer by layer", CTA "See What's Inside" to `#explore`. Pick whichever already supports kicker + accent; if neither does, extend via an optional prop with a default (no behaviour change for existing pages). |
| Stat strip | `StatsBar` | Dark tone, four items from data. |
| Footer | `Footer` | Add a "How we build" link. |

### 3.2 New components in `packages/ui/src/components/`

Each ships with `.tsx`, `.css`, `.stories.tsx`, `.test.tsx` and an export in `packages/ui/src/index.ts`,
following the existing component folders.

**`LayerExplorer`** (container)
- Props: `parts: BuildPart[]`, `initialPartId?`, `stickyTopOffset` (64 desktop, 56 phone),
  `onTabChange?`, `onLayerView?`, `onReachedEnd?`, `renderIllustration?` (escape hatch for a future
  interactive drawing).
- Composes `LayerTabs`, `LayerPanel` and a list of `LayerCard`. Owns `activePartId` and
  `currentLayerId` only; everything else is derived.
- Tab change: swap panel and list, jump (no animated scroll) to the top of the panel, layer 1 current.
- Reads and writes the URL hash (`#foundation`, `#wall`, `#roof`) through `useHashSelection`.

**`LayerTabs`** - WAI-ARIA tabs: `role="tablist"`, three `role="tab"` buttons, `aria-selected`,
roving tabindex, Left/Right and Home/End. 52px tall (48px phone), one word each, full colour change
when selected (not only an underline).

**`LayerPanel`** - sticky panel: illustration box (reserved size, 200ms cross-fade, no fade under
`prefers-reduced-motion`) and summary (title, lead, layer count, "Now reading: 5. Damp-proof membrane",
segmented progress bar). Gains the `shadow-overlay` token, fading in over 300ms, once the list scrolls
beneath it (sentinel element + IntersectionObserver). "Now reading" is `aria-live="polite"`, debounced
500ms so it announces only real changes.

**`LayerCard`** - one `article` per layer: `h3` numbered name, thickness or tag, optional option chip,
and a `dl` with What it is / Why it matters to you / Question to ask any builder. `id` = layer id,
`scroll-margin-top` = header + measured panel height (CSS custom property set by the panel).

**`BuilderChecklist`** - section heading, intro, "Copy the Checklist" button (Clipboard API with a
plain-text fallback; label changes to "Copied to clipboard" for 3s, announced politely), and a
three-column table (`th scope="row"` for the question). Stacks to label/value pairs under 640px.
Props: `rows`, `onCopy?`. Generic enough for any comparison checklist.

**`SizeQuotePicker`** - dark section: heading, copy, phone link, `role="group"` of size buttons with
`aria-pressed`, live summary ("The Studio, 25m², from €43,450."), and a "Get a Free Quote" link to
`/contact?product=<slug>`. Props: `sizes`, `defaultSizeId`, `onSizePick?`, `onQuoteClick?`,
`renderLink`. Router-agnostic like the other shared components.

### 3.3 New hooks (`packages/ui/src/hooks/` or colocated)

- `useCurrentLayer(layerIds, panelRef)` - IntersectionObserver whose root margin is the bottom edge of
  the sticky panel. The current layer is the last one whose heading has passed that edge; at the end of
  the list the last layer is current. Returns `{ currentLayerId, index }`.
- `useHashSelection(ids, defaultId)` - maps `location.hash` to a part id and back; also resolves a
  layer hash (`#walls-frame`) to its part and scrolls to it.
- `useDwell(value, ms, callback)` - fires once per value after it stays unchanged for `ms`
  (used for `layer_view` at 1000ms).

### 3.4 Responsive layout

| Device | Range | Panel | List |
| --- | --- | --- | --- |
| Desktop | >= 1025px | Tabs 52px, picture 8 cols x 400px, summary 4 cols | Name 300px, labels 220px, text; rows 32px apart |
| Tablet | 641-1024px | Tabs 52px, picture 5 cols x 400px, summary 3 cols | Name above, labels 190px, text |
| Phone | <= 640px | Tabs 48px, picture full width x 250px, "Now reading" and progress below (about 370px) | Stacked; the part summary becomes the first list item |

Typography: body 18/30 (17/27 phone), labels 16px, layer names 26px (22px phone). All reading text uses
the `title` colour token; `ink-muted` is not used for anything that must be read. Touch targets >= 44px,
2px accent focus ring, links underlined.

---

## 4. Page and Routing

- `apps/web/src/routes/HowWeBuild.tsx` (+ `HowWeBuild.css` only if page-level spacing is needed):
  purely presentational composition of the sections above, data from `how-we-build-data.ts`.
- `route-config.tsx`: add `'/how-we-build': HowWeBuild` to `componentMap`.
- `routes-metadata.ts`: new entry with title, description, canonical, Open Graph image, Twitter card,
  sitemap priority 0.7. Schema: `WebPage` plus `BreadcrumbList`; `FAQPage` built from
  `BUILDER_CHECKLIST` (question and our answer) so the schema text is generated from the same source as
  the visible table.
- Prerender and sitemap pick the route up automatically from `routesMetadata`; verify with
  `verify:build` and `verify:sitemap`.
- Header nav and footer links; a contextual link from the garden room and house extension pages
  ("See what's inside the walls").

---

## 5. Analytics

New module `apps/web/src/analytics/events.ts` exposing `trackEvent(name, params)`, which calls
`window.gtag('event', ...)` only when GA consent is granted (via `consent.ts`) and is a no-op during
prerender. The page passes thin callbacks to the components.

| Event | Fires on | Payload |
| --- | --- | --- |
| `tab_view` | Tab change | `tab` |
| `layer_view` | A layer stays current for 1s (once per layer per page view) | `tab`, `layer` |
| `reached_end` | Last layer of a tab becomes current | `tab` |
| `size_pick` | Size button | `size` |
| `quote_click` | Get a Free Quote | `size` |
| `checklist_copy` | Copy the Checklist | none |

---

## 6. Testing

- **Data integrity** (`data/__tests__/how-we-build-data.test.ts`): layer counts per part, unique
  markers, option groups well-formed, every illustration path exists on disk, checklist has 9 rows,
  quote sizes resolve to known contact slugs.
- **Components** (Vitest + Testing Library in `packages/ui`): tab keyboard model and ARIA attributes;
  hash in and out; current-layer derivation with a mocked IntersectionObserver; live-region debounce;
  copy button success and fallback; size picker `aria-pressed` and generated link; reduced-motion class.
- **Route**: renders at `/how-we-build`, has an `h1`, the route has a component and metadata entry
  (extends the routing test proposed in `improvement-plan.md`).
- **Storybook**: a story per component plus explorer stories for each part and the phone viewport.
- **Manual**: desktop 1440, tablet 834, phone 390 against the canvas artboards; VoiceOver and NVDA
  pass on tabs and "Now reading"; Lighthouse accessibility 100, CLS < 0.05 while drawings swap.

---

## 7. Task Order

1. Types and data file, with data-integrity tests (red, then green).
2. Export and optimise drawings into `public/resource/how-we-build/`.
3. `LayerTabs`, `LayerCard`, then hooks (`useCurrentLayer`, `useHashSelection`, `useDwell`).
4. `LayerPanel`, then `LayerExplorer` composing them; stories for all three devices.
5. `BuilderChecklist` and `SizeQuotePicker`.
6. `HowWeBuild` route, route-config, metadata and schema, nav and footer links.
7. Analytics adapter and wiring.
8. Responsive and accessibility pass, Storybook review against the canvas, `npm test`, `npm run lint`,
   `verify:build`, `verify:sitemap`, `graphify update .`.

---

## 8. Open Before Launch

- Confirm every figure, layer description and checklist answer against the current specification
  (the canvas copy is marked draft).
- Updated Wall and Roof illustrations (Foundation is final); keep one numbered marker per layer and the
  reserved box sizes.
- Hero photograph (see section 2).
- Confirm that the quote link should use the existing `product` query parameter
  (`/contact?product=garden-room-25`) rather than a new `size` parameter.
- Usability check with three or four customers aged 45+ on their own phones: switch tab, read a layer,
  find the quote button.
