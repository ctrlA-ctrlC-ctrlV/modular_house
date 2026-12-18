/**
 * LayerPanel Storybook Stories
 * =============================================================================
 *
 * PURPOSE:
 * Visual documentation of the sticky layer panel at the three device sizes,
 * with the part tabs in its header slot and a control that steps through the
 * layers, so the cross-fade, "Now reading" and progress can be checked.
 *
 * STORIES:
 * 1. Desktop   -- the Storybook canvas width; the desktop grid applies above
 *                 1024px.
 * 2. Tablet    -- `tablet` viewport (834px): drawing 5 columns, summary 3.
 * 3. Phone     -- `mobile2` viewport (414px, the closest preset to the
 *                 plan's 390px): drawing 250px, summary hidden.
 * 4. WithTabs  -- the part tabs placed in the header slot.
 *
 * FIXTURE DRAWINGS:
 * Storybook serves no static files for this package, so each layer gets a
 * generated SVG (stacked bands, the current one in the accent colour) as a
 * data URI. The real drawings are used by the page (apps/web).
 *
 * =============================================================================
 */

import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { LayerPanel } from './LayerPanel';
import { LayerTabs } from '../LayerTabs/LayerTabs';
import type { BuildLayer, BuildPart, LayerIllustration } from '../LayerExplorer/layer-explorer.types';

/* =============================================================================
   SHARED FIXTURE DATA
   ============================================================================= */

/** Layer names and markers of the fixture wall. */
const WALL_ENTRIES: ReadonlyArray<readonly [string, string]> = [
  ['1A', 'Composite cladding'],
  ['1B', 'Silicone render'],
  ['2A', 'Battens and air gap'],
  ['2B', 'Render mesh'],
  ['3', 'EPS insulation'],
  ['4', 'Breather membrane'],
  ['5', 'OSB board'],
  ['6', 'Light steel frame'],
];

/** Draws one band per layer, highlighting `highlight`, as an SVG data URI. */
function drawBands(highlight: number): LayerIllustration {
  const bands = WALL_ENTRIES.map(
    (_entry: readonly [string, string], index: number) =>
      `<rect x="${20 + index * 60}" y="40" width="48" height="440" rx="4" fill="${
        index === highlight ? '#b55329' : '#d8d6cf'
      }"/>`,
  ).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 520">${bands}</svg>`;
  return {
    src: `data:image/svg+xml,${encodeURIComponent(svg)}`,
    width: 520,
    height: 520,
    alt: `${WALL_ENTRIES[highlight][1]} highlighted in the wall build-up`,
  };
}

const WALL_LAYERS: ReadonlyArray<BuildLayer> = WALL_ENTRIES.map(
  ([marker, name]: readonly [string, string], index: number) => ({
    id: `story-wall-${index}`,
    marker,
    name,
    whatItIs: 'What it is.',
    whyItMatters: 'Why it matters.',
    questionToAsk: 'Question to ask.',
    illustration: drawBands(index),
  }),
);

const WALL: BuildPart = {
  id: 'wall',
  tabLabel: 'Wall',
  title: 'The walls',
  lead: 'Every wall is built in layers, from the cladding outside to the board you paint inside.',
  summary: '212mm of structure and insulation before finishes — 190mm of it is insulation.',
  layers: WALL_LAYERS,
};

/* =============================================================================
   META CONFIGURATION
   ============================================================================= */

/** Panel with "Previous" and "Next" controls under it. */
function SteppingPanel({ withTabs }: { withTabs: boolean }) {
  const [index, setIndex] = useState(0);
  const [tab, setTab] = useState('wall');
  const tabs = withTabs ? (
    <LayerTabs
      tabs={[
        { id: 'foundation', label: 'Foundation', controlsId: 'story-list' },
        { id: 'wall', label: 'Wall', controlsId: 'story-list' },
        { id: 'roof', label: 'Roof', controlsId: 'story-list' },
      ]}
      activeId={tab}
      onSelect={setTab}
      ariaLabel="Part of the building"
    />
  ) : undefined;
  return (
    <div>
      <LayerPanel part={WALL} partIndex={1} partCount={3} currentLayer={WALL_LAYERS[index]} header={tabs} />
      {/* The tabs name `story-list` in `aria-controls`; the story supplies that tab panel. */}
      {withTabs ? (
        <p id="story-list" role="tabpanel" aria-labelledby={`story-list-tab-${tab}`} style={{ padding: '0 16px' }}>
          Layer list of the selected part ({tab}).
        </p>
      ) : null}
      <div style={{ display: 'flex', gap: 8, padding: 16 }}>
        <button type="button" onClick={() => setIndex((value: number) => Math.max(0, value - 1))}>
          Previous layer
        </button>
        <button
          type="button"
          onClick={() => setIndex((value: number) => Math.min(WALL_LAYERS.length - 1, value + 1))}
        >
          Next layer
        </button>
      </div>
    </div>
  );
}

const meta: Meta<typeof LayerPanel> = {
  title: 'Components/LayerPanel',
  component: LayerPanel,
  parameters: {
    /*
     * Accessibility violations fail the story test run for this component
     * (specs/014-info-page/implementation-script.md, section "Worklist",
     * task T23); the project default in .storybook/preview.ts only reports them.
     */
    a11y: { test: 'error' },
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  args: {
    part: WALL,
    partIndex: 1,
    partCount: 3,
    currentLayer: WALL_LAYERS[4],
  },
};

export default meta;
type Story = StoryObj<typeof LayerPanel>;

/* =============================================================================
   STORIES
   ============================================================================= */

/** Canvas-width layout (desktop grid above 1024px), stepping through the wall layers. */
export const Desktop: Story = {
  render: () => <SteppingPanel withTabs={false} />,
};

/** Tablet viewport: drawing 5 of 8 columns. */
export const Tablet: Story = {
  render: () => <SteppingPanel withTabs={false} />,
  globals: {
    viewport: { value: 'tablet', isRotated: false },
  },
};

/** Phone viewport (414px): 250px drawing, "Now reading" and progress below. */
export const Phone: Story = {
  render: () => <SteppingPanel withTabs />,
  globals: {
    viewport: { value: 'mobile2', isRotated: false },
  },
};

/** The part tabs in the header slot, as the explorer composes them. */
export const WithTabs: Story = {
  render: () => <SteppingPanel withTabs />,
};
