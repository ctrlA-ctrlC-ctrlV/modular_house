/**
 * How We Build responsive and accessibility checks (task T23)
 * =============================================================================
 *
 * PURPOSE:
 * Reads computed styles and layout boxes of the How We Build components in a
 * real browser at the three reference widths, and compares them with plan
 * section "3.4 Responsive layout" (table and typography paragraph):
 *   - Panel: tabs 52px (48px phone); drawing 8 of 12 columns x 400px with the
 *     summary in 4 (desktop), 5 of 8 x 400px with the summary in 3 (tablet),
 *     full width x 250px with "Now reading" and progress below (phone).
 *   - List: name column 300px and 220px labels (desktop); name above and
 *     190px labels (tablet); stacked, with the part summary first (phone);
 *     rows 32px apart.
 *   - Typography: body 18/30 (17/27 phone), labels 16px, layer names 26px
 *     (22px phone).
 *   - Colour: reading text uses the `title` token (#121414 on light
 *     sections; on the dark quote section the site's `--brand-white`,
 *     #fefefe, which stands for the canvas #ffffff), never `ink-muted`.
 *   - Interaction: touch targets at least 44px, a 2px focus ring, and
 *     underlined links.
 *
 * RENDERING:
 * Each component is rendered from its own Storybook story through
 * `composeStories`, so the checks run on the same props the stories show and
 * no fixture is duplicated here. The viewport is set with `page.viewport`
 * before rendering; media queries then resolve as on a device of that width.
 * The site stylesheet (apps/web/src/styles/style.css) is loaded first, as
 * .storybook/preview.ts does, because its element rules apply on the live
 * page: `p` is set to `--brand-slate` and a light weight, which overrides a
 * colour a component paragraph only inherits. Checking without it would
 * pass components that read grey on the site.
 *
 * EXTENSION POINTS:
 * - A new reference width is one entry in VIEWPORTS plus its column in the
 *   expectation tables.
 * - A new text rule is one row in TYPE_RULES or READING_TEXT.
 *
 * SOURCES:
 * - specs/014-info-page/plan.md, section "3.4 Responsive layout".
 * - specs/014-info-page/implementation-script.md, section "Worklist",
 *   task T23.
 *
 * =============================================================================
 */

import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup, render } from '@testing-library/react';
import { composeStories } from '@storybook/react';
import '../../../../apps/web/src/styles/style.css';
import * as ExplorerStories from '../components/LayerExplorer/LayerExplorer.stories';
import * as ChecklistStories from '../components/BuilderChecklist/BuilderChecklist.stories';
import * as QuoteStories from '../components/SizeQuotePicker/SizeQuotePicker.stories';

/* =============================================================================
   SECTION 1: REFERENCE VIEWPORTS AND TOKENS
   ============================================================================= */

/** Device classes of plan section "3.4 Responsive layout". */
type DeviceClass = 'desktop' | 'tablet' | 'phone';

/** One reference viewport. */
interface ReferenceViewport {
  /** Device class whose rules apply at this width. */
  device: DeviceClass;
  /** Viewport width in CSS pixels. */
  width: number;
  /** Viewport height in CSS pixels. */
  height: number;
}

/** The three widths named in plan section "6. Testing", "Manual" bullet. */
const VIEWPORTS: ReadonlyArray<ReferenceViewport> = [
  { device: 'desktop', width: 1440, height: 900 },
  { device: 'tablet', width: 834, height: 1112 },
  { device: 'phone', width: 390, height: 844 },
];

/** `title` token on light sections (#121414). */
const TITLE_ON_LIGHT = 'rgb(18, 20, 20)';

/**
 * `title` token on dark sections: the site's `--brand-white` (#fefefe in
 * apps/web/src/styles/style.css), which the component CSS uses for on-panel
 * ink. The canvas value is #ffffff.
 */
const TITLE_ON_DARK = 'rgb(254, 254, 254)';

/** Lightest weight allowed for reading text; the site's light weight (300) is too thin at body sizes. */
const MIN_READING_WEIGHT = 400;

/** Accent token (#b55329), the focus ring colour on light sections. */
const ACCENT = 'rgb(181, 83, 41)';

/** Ochre token (#f1cc53), the focus ring colour on the dark quote section. */
const OCHRE = 'rgb(241, 204, 83)';

/** Minimum touch target edge, in CSS pixels. */
const MIN_TOUCH_TARGET = 44;

/* =============================================================================
   SECTION 2: STORIES AND HELPERS
   ============================================================================= */

const { WallDesktop1440: ExplorerStory } = composeStories(ExplorerStories);
const { Default: ChecklistStory } = composeStories(ChecklistStories);
const { Desktop1440: QuoteStory } = composeStories(QuoteStories);

/** Renders the explorer, the checklist and the quote section, in page order. */
function renderPage(): void {
  render(
    <div>
      <ExplorerStory />
      <ChecklistStory />
      <QuoteStory />
    </div>,
  );
}

/** Returns the first element matching `selector`, failing the test when it is missing. */
function one(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) {
    throw new Error(`Missing ${selector}`);
  }
  return element;
}

/** Returns every element matching `selector`, failing the test when there is none. */
function all(selector: string): HTMLElement[] {
  const elements = Array.from(document.querySelectorAll<HTMLElement>(selector));
  if (elements.length === 0) {
    throw new Error(`Missing ${selector}`);
  }
  return elements;
}

/** Parses a computed pixel length such as '26px'. */
function px(value: string): number {
  return Number.parseFloat(value);
}

/** Number of tracks in a computed `grid-template-columns` value. */
function trackCount(element: HTMLElement): number {
  return getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length;
}

afterEach(() => {
  cleanup();
});

/* =============================================================================
   SECTION 3: EXPECTATION TABLES
   ============================================================================= */

/** Font size and line height in pixels; `lineHeight` is omitted for single-line labels. */
interface TypeSpec {
  size: number;
  lineHeight?: number;
}

/** A typography rule: elements and their type at each device class. */
interface TypeRule {
  /** What the rule covers, used in the test name. */
  name: string;
  /** Selector of every element the rule applies to. */
  selector: string;
  /** Expected type per device class; a missing class means "not shown there". */
  spec: Partial<Record<DeviceClass, TypeSpec>>;
}

/** Body 18/30 (17/27 phone). */
const BODY: Record<DeviceClass, TypeSpec> = {
  desktop: { size: 18, lineHeight: 30 },
  tablet: { size: 18, lineHeight: 30 },
  phone: { size: 17, lineHeight: 27 },
};

/** Labels 16px at every width. */
const LABEL: Record<DeviceClass, TypeSpec> = {
  desktop: { size: 16 },
  tablet: { size: 16 },
  phone: { size: 16 },
};

/** Typography of plan section "3.4 Responsive layout". */
const TYPE_RULES: ReadonlyArray<TypeRule> = [
  { name: 'layer text (body)', selector: '.layer-card__description', spec: BODY },
  { name: 'checklist intro (body)', selector: '.builder-checklist__intro', spec: BODY },
  {
    name: 'checklist answers and reasons (body)',
    selector: '.builder-checklist__answer, .builder-checklist__reason',
    spec: BODY,
  },
  { name: 'quote copy (body)', selector: '.size-quote-picker__copy', spec: BODY },
  { name: 'part summary in the list (phone body)', selector: '.layer-explorer__intro-text', spec: { phone: BODY.phone } },
  { name: 'layer labels', selector: '.layer-card__term', spec: LABEL },
  { name: 'layer measure chip', selector: '.layer-card__meta', spec: LABEL },
  {
    name: 'layer names',
    selector: '.layer-card__name',
    spec: { desktop: { size: 26 }, tablet: { size: 26 }, phone: { size: 22 } },
  },
];

/** Reading text and the `title` colour it must use. */
const READING_TEXT: ReadonlyArray<{ selector: string; color: string }> = [
  { selector: '.layer-card__name', color: TITLE_ON_LIGHT },
  { selector: '.layer-card__meta', color: TITLE_ON_LIGHT },
  { selector: '.layer-card__term', color: TITLE_ON_LIGHT },
  { selector: '.layer-card__description', color: TITLE_ON_LIGHT },
  { selector: '.layer-panel__title', color: TITLE_ON_LIGHT },
  { selector: '.layer-panel__lead', color: TITLE_ON_LIGHT },
  { selector: '.layer-panel__now', color: TITLE_ON_LIGHT },
  { selector: '.layer-panel__hint', color: TITLE_ON_LIGHT },
  { selector: '.layer-explorer__intro-text', color: TITLE_ON_LIGHT },
  { selector: '.builder-checklist__heading', color: TITLE_ON_LIGHT },
  { selector: '.builder-checklist__intro', color: TITLE_ON_LIGHT },
  { selector: '.builder-checklist__question', color: TITLE_ON_LIGHT },
  { selector: '.builder-checklist__answer', color: TITLE_ON_LIGHT },
  { selector: '.builder-checklist__reason', color: TITLE_ON_LIGHT },
  { selector: '.size-quote-picker__heading', color: TITLE_ON_DARK },
  { selector: '.size-quote-picker__copy', color: TITLE_ON_DARK },
  { selector: '.size-quote-picker__size-name', color: TITLE_ON_DARK },
  { selector: '.size-quote-picker__size-meta', color: TITLE_ON_DARK },
  { selector: '.size-quote-picker__summary-label', color: TITLE_ON_DARK },
  { selector: '.size-quote-picker__summary-text', color: TITLE_ON_DARK },
];

/** Controls that must be at least 44px in both directions, and their focus ring colour. */
const CONTROLS: ReadonlyArray<{ selector: string; ring: string }> = [
  { selector: '.layer-tabs__tab', ring: ACCENT },
  { selector: '.builder-checklist__copy', ring: ACCENT },
  { selector: '.size-quote-picker__size', ring: OCHRE },
  { selector: '.size-quote-picker__cta', ring: OCHRE },
];

/** Expected tab height per device class. */
const TAB_HEIGHT: Record<DeviceClass, number> = { desktop: 52, tablet: 52, phone: 48 };

/** Expected drawing height per device class. */
const FIGURE_HEIGHT: Record<DeviceClass, number> = { desktop: 400, tablet: 400, phone: 250 };

/** Panel grid per device class: total columns, drawing span and summary span; `null` when stacked. */
const PANEL_GRID: Record<DeviceClass, { columns: number; figure: number; summary: number } | null> = {
  desktop: { columns: 12, figure: 8, summary: 4 },
  tablet: { columns: 8, figure: 5, summary: 3 },
  phone: null,
};

/** Label column width per device class; `null` when the labels stack above the text. */
const LABEL_COLUMN: Record<DeviceClass, number | null> = { desktop: 220, tablet: 190, phone: null };

/* =============================================================================
   SECTION 4: TESTS
   ============================================================================= */

describe.each(VIEWPORTS)('How We Build at $width px ($device)', ({ device, width, height }) => {
  /** Sets the viewport, then renders, so media queries match from the first paint. */
  async function setUp(): Promise<void> {
    await page.viewport(width, height);
    renderPage();
  }

  /* ---------------------------------------------------------------------------
     Panel
     --------------------------------------------------------------------------- */

  it(`sizes the tabs ${TAB_HEIGHT[device]}px tall`, async () => {
    await setUp();
    all('.layer-tabs__tab').forEach((tab) => {
      expect(tab.getBoundingClientRect().height).toBe(TAB_HEIGHT[device]);
    });
  });

  it(`reserves a ${FIGURE_HEIGHT[device]}px drawing box`, async () => {
    await setUp();
    expect(one('.layer-panel__figure').getBoundingClientRect().height).toBe(FIGURE_HEIGHT[device]);
  });

  it('places the drawing and the summary as the panel row of the table', async () => {
    await setUp();
    const body = one('.layer-panel__body');
    const figure = one('.layer-panel__figure');
    const summary = one('.layer-panel__summary');
    const grid = PANEL_GRID[device];

    if (grid) {
      expect(trackCount(body)).toBe(grid.columns);
      expect(getComputedStyle(figure).gridColumnStart).toBe(`span ${grid.figure}`);
      expect(getComputedStyle(summary).gridColumnStart).toBe(`span ${grid.summary}`);
      expect(summary.getBoundingClientRect().left).toBeGreaterThan(figure.getBoundingClientRect().right);
    } else {
      /* Phone: full-width drawing, with "Now reading" and progress below it. */
      expect(figure.getBoundingClientRect().width).toBeCloseTo(body.getBoundingClientRect().width, 0);
      expect(one('.layer-panel__now').getBoundingClientRect().top).toBeGreaterThanOrEqual(
        figure.getBoundingClientRect().bottom,
      );
      expect(getComputedStyle(one('.layer-panel__progress')).display).not.toBe('none');
      expect(getComputedStyle(one('.layer-panel__title')).display).toBe('none');
    }
  });

  if (device === 'phone') {
    it('keeps the phone panel to about 370px', async () => {
      await setUp();
      const panelHeight = one('.layer-panel').getBoundingClientRect().height;
      expect(panelHeight).toBeGreaterThanOrEqual(340);
      expect(panelHeight).toBeLessThanOrEqual(400);
    });
  }

  /* ---------------------------------------------------------------------------
     List
     --------------------------------------------------------------------------- */

  it('lays out the layer name and labels as the list row of the table', async () => {
    await setUp();
    const card = all('.layer-card')[0];
    const header = card.querySelector<HTMLElement>('.layer-card__header');
    const details = card.querySelector<HTMLElement>('.layer-card__details');
    const term = card.querySelector<HTMLElement>('.layer-card__term');
    const description = card.querySelector<HTMLElement>('.layer-card__description');
    if (!header || !details || !term || !description) {
      throw new Error('Layer card is missing a part');
    }
    const labelColumn = LABEL_COLUMN[device];

    if (device === 'desktop') {
      /* Name column 300px beside the details. */
      expect(header.getBoundingClientRect().width).toBe(300);
      expect(details.getBoundingClientRect().left).toBeGreaterThan(header.getBoundingClientRect().right);
    } else {
      /* Name above the details. */
      expect(details.getBoundingClientRect().top).toBeGreaterThanOrEqual(header.getBoundingClientRect().bottom);
    }

    if (labelColumn !== null) {
      expect(term.getBoundingClientRect().width).toBe(labelColumn);
      expect(description.getBoundingClientRect().left).toBeGreaterThan(term.getBoundingClientRect().right);
    } else {
      /* Phone: each label stacks above its text. */
      expect(description.getBoundingClientRect().top).toBeGreaterThanOrEqual(term.getBoundingClientRect().bottom);
      expect(description.getBoundingClientRect().left).toBe(term.getBoundingClientRect().left);
    }
  });

  it('keeps list rows 32px apart', async () => {
    await setUp();
    all('.layer-card').forEach((card) => {
      const style = getComputedStyle(card);
      expect(px(style.paddingTop)).toBe(32);
      expect(px(style.paddingBottom)).toBe(32);
    });
  });

  it(device === 'phone' ? 'opens the list with the part summary' : 'keeps the part summary in the panel', async () => {
    await setUp();
    const intro = one('.layer-explorer__intro');
    if (device === 'phone') {
      expect(getComputedStyle(intro).display).not.toBe('none');
      expect(intro.getBoundingClientRect().bottom).toBeLessThanOrEqual(all('.layer-card')[0].getBoundingClientRect().top);
    } else {
      expect(getComputedStyle(intro).display).toBe('none');
      expect(getComputedStyle(one('.layer-panel__lead')).display).not.toBe('none');
    }
  });

  /* ---------------------------------------------------------------------------
     Typography and colour
     --------------------------------------------------------------------------- */

  it.each(TYPE_RULES.filter((rule) => rule.spec[device] !== undefined))('sets the type of $name', async (rule) => {
    await setUp();
    const spec = rule.spec[device];
    if (!spec) {
      throw new Error(`No ${device} spec for ${rule.name}`);
    }
    all(rule.selector).forEach((element) => {
      const style = getComputedStyle(element);
      expect(px(style.fontSize)).toBe(spec.size);
      if (spec.lineHeight !== undefined) {
        expect(px(style.lineHeight)).toBe(spec.lineHeight);
      }
    });
  });

  it('draws every reading text in the title colour', async () => {
    await setUp();
    const mismatches = READING_TEXT.flatMap(({ selector, color }) =>
      all(selector)
        .map((element) => getComputedStyle(element).color)
        .filter((actual) => actual !== color)
        .map((actual) => `${selector}: ${actual} (expected ${color})`),
    );
    expect(mismatches).toEqual([]);
  });

  it(`sets every reading text at weight ${MIN_READING_WEIGHT} or heavier`, async () => {
    await setUp();
    const thin = READING_TEXT.flatMap(({ selector }) =>
      all(selector)
        .map((element) => Number(getComputedStyle(element).fontWeight))
        .filter((weight) => weight < MIN_READING_WEIGHT)
        .map((weight) => `${selector}: ${weight}`),
    );
    expect(thin).toEqual([]);
  });

  /* ---------------------------------------------------------------------------
     Interaction
     --------------------------------------------------------------------------- */

  it(`makes every control at least ${MIN_TOUCH_TARGET}px in both directions`, async () => {
    await setUp();
    const small = CONTROLS.flatMap(({ selector }) =>
      all(selector)
        .map((element) => ({ selector, box: element.getBoundingClientRect() }))
        .filter(({ box }) => box.width < MIN_TOUCH_TARGET || box.height < MIN_TOUCH_TARGET)
        .map(({ selector: name, box }) => `${name}: ${box.width}x${box.height}`),
    );
    expect(small).toEqual([]);
  });

  it('shows a 2px focus ring on every control and on the phone link', async () => {
    await setUp();
    const targets = [...CONTROLS, { selector: '.size-quote-picker__phone', ring: OCHRE }];
    targets.forEach(({ selector, ring }) => {
      const element = all(selector)[0];
      element.focus();
      expect(element.matches(':focus-visible')).toBe(true);
      const style = getComputedStyle(element);
      expect(style.outlineStyle).toBe('solid');
      expect(px(style.outlineWidth)).toBe(2);
      expect(style.outlineColor).toBe(ring);
    });
  });

  it('underlines links', async () => {
    await setUp();
    all('.size-quote-picker a, .builder-checklist a, .layer-explorer a').forEach((link) => {
      expect(getComputedStyle(link).textDecorationLine).toContain('underline');
    });
  });
});
