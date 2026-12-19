/**
 * LayerExplorer Storybook Stories
 * =============================================================================
 *
 * PURPOSE:
 * Visual documentation of the composed layer explorer for each part at the
 * three widths the design was drawn at (specs/014-info-page/plan.md,
 * section "6. Testing", "Storybook"): 1440 (desktop), 834 (tablet) and 390
 * (phone).
 *
 * STORIES:
 * Foundation, Wall and Roof, each as Desktop1440, Tablet834 and Phone390.
 * The part is chosen with `initialPartId`; the width with a custom viewport
 * preset. The explorer sits between two spacers so the panel can stick and
 * the list can scroll beneath it.
 *
 * FIXTURE DATA:
 * Storybook serves no static files for this package, so each layer gets a
 * generated SVG drawing (stacked bands, the layer's own in the accent
 * colour) as a data URI. Wording is short placeholder text; the page uses
 * the real data from apps/web.
 *
 * =============================================================================
 */

import type { Meta, StoryObj } from '@storybook/react';
import { LayerExplorer } from './LayerExplorer';
import type { BuildLayer, BuildPart, BuildPartId, LayerIllustration } from './layer-explorer.types';

/* =============================================================================
   SHARED FIXTURE DATA
   ============================================================================= */

/** Draws `count` horizontal bands with band `highlight` in the accent colour. */
function drawBands(count: number, highlight: number, alt: string): LayerIllustration {
  const height = 480 / count;
  const bands = [...Array(count).keys()]
    .map(
      (index: number) =>
        `<rect x="40" y="${20 + index * height}" width="460" height="${height - 6}" rx="3" fill="${
          index === highlight ? '#b55329' : '#d8d6cf'
        }"/>`,
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 520">${bands}</svg>`;
  return { src: `data:image/svg+xml,${encodeURIComponent(svg)}`, width: 540, height: 520, alt };
}

/** Builds a part from marker and name pairs. */
function buildPart(
  id: BuildPartId,
  tabLabel: string,
  title: string,
  entries: ReadonlyArray<readonly [string, string, number?]>,
): BuildPart {
  const layers: ReadonlyArray<BuildLayer> = entries.map(
    ([marker, name, thicknessMm]: readonly [string, string, number?], index: number) => ({
      id: `story-${id}-${index}`,
      marker,
      name,
      thicknessMm,
      tag: thicknessMm === undefined ? 'Layer' : undefined,
      whatItIs: `What the ${name.toLowerCase()} is and where it sits in the build-up.`,
      whyItMatters: 'Why this layer matters to the people who live in the room.',
      questionToAsk: 'A question to ask any builder about this layer.',
      illustration: drawBands(entries.length, index, `${name} highlighted in the ${id} build-up`),
    }),
  );
  return {
    id,
    tabLabel,
    title,
    lead: `How the ${id} is built, from the outside in.`,
    summary: 'A one-line summary of the part.',
    layers,
  };
}

const PARTS: ReadonlyArray<BuildPart> = [
  buildPart('foundation', 'Foundation', 'The foundation', [
    ['1', 'Floor finish', 18],
    ['2', 'Screed', 50],
    ['3', 'Floor insulation', 100],
    ['4', 'Concrete slab', 150],
    ['5', 'Damp-proof membrane'],
  ]),
  buildPart('wall', 'Wall', 'The walls', [
    ['1A', 'Composite cladding'],
    ['1B', 'Silicone render'],
    ['2', 'EPS insulation', 100],
    ['3', 'Breather membrane'],
    ['4', 'Light steel frame', 90],
    ['5', 'Plasterboard', 12],
  ]),
  buildPart('roof', 'Roof', 'The roof', [
    ['1', 'EPDM membrane'],
    ['2', 'Roof deck', 18],
    ['3', 'Rigid insulation', 150],
    ['4', 'Roof frame', 200],
  ]),
];

/** Ids of the custom viewport presets. */
type ViewportPresetId = 'desktop1440' | 'tablet834' | 'phone390';

/** A Storybook viewport preset. */
interface ViewportPreset {
  name: string;
  styles: { width: string; height: string };
  type: 'desktop' | 'tablet' | 'mobile';
}

/** Viewport presets at the widths of the design artboards. */
const VIEWPORTS: Readonly<Record<ViewportPresetId, ViewportPreset>> = {
  desktop1440: { name: 'Desktop 1440', styles: { width: '1440px', height: '900px' }, type: 'desktop' },
  tablet834: { name: 'Tablet 834', styles: { width: '834px', height: '1112px' }, type: 'tablet' },
  phone390: { name: 'Phone 390', styles: { width: '390px', height: '844px' }, type: 'mobile' },
};

/* =============================================================================
   META CONFIGURATION
   ============================================================================= */

const meta: Meta<typeof LayerExplorer> = {
  title: 'Components/LayerExplorer',
  component: LayerExplorer,
  parameters: {
    /*
     * Accessibility violations fail the story test run for this component
     * (specs/014-info-page/implementation-script.md, section "Worklist",
     * task T23); the project default in .storybook/preview.ts only reports them.
     */
    a11y: { test: 'error' },
    layout: 'fullscreen',
    viewport: { options: VIEWPORTS },
  },
  tags: ['autodocs'],
  args: {
    parts: PARTS,
    stickyTopOffset: { desktop: 64, phone: 56 },
  },
  render: (args) => (
    <div>
      <div style={{ height: 200, padding: 24 }}>Content above the explorer</div>
      <LayerExplorer {...args} />
      <div style={{ height: 600, padding: 24 }}>Content below the explorer</div>
    </div>
  ),
};

export default meta;
type Story = StoryObj<typeof LayerExplorer>;

/** Builds a story for a part at a viewport preset. */
function story(partId: BuildPartId, viewport: ViewportPresetId): Story {
  return {
    args: { initialPartId: partId },
    globals: { viewport: { value: viewport, isRotated: false } },
  };
}

/* =============================================================================
   STORIES
   ============================================================================= */

export const FoundationDesktop1440: Story = story('foundation', 'desktop1440');
export const FoundationTablet834: Story = story('foundation', 'tablet834');
export const FoundationPhone390: Story = story('foundation', 'phone390');
export const WallDesktop1440: Story = story('wall', 'desktop1440');
export const WallTablet834: Story = story('wall', 'tablet834');
export const WallPhone390: Story = story('wall', 'phone390');
export const RoofDesktop1440: Story = story('roof', 'desktop1440');
export const RoofTablet834: Story = story('roof', 'tablet834');
export const RoofPhone390: Story = story('roof', 'phone390');
