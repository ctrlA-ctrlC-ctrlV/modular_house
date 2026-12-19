/**
 * LayerCard Storybook Stories
 * =============================================================================
 *
 * PURPOSE:
 * Visual documentation of LayerCard for the three layer shapes the explorer
 * renders, plus the current-layer state.
 *
 * STORIES:
 * 1. PlainLayer  -- a layer with a thickness ('90mm').
 * 2. TaggedLayer -- a layer described by a tag instead of a thickness.
 * 3. OptionLayer -- an A/B finish option with its option note.
 * 4. Current     -- the plain layer marked as the one being read.
 *
 * =============================================================================
 */

import type { Meta, StoryObj } from '@storybook/react';
import { LayerCard } from './LayerCard';
import type { BuildLayer } from '../LayerExplorer/layer-explorer.types';

/* =============================================================================
   SHARED FIXTURE DATA
   ============================================================================= */

/** Generic drawing descriptor; the card does not render the drawing. */
const ILLUSTRATION = { src: '/story/drawing.svg', width: 540, height: 600, alt: 'Layer highlighted' };

const PLAIN_LAYER: BuildLayer = {
  id: 'story-frame',
  marker: '6',
  name: 'Light steel frame',
  thicknessMm: 90,
  whatItIs: 'The skeleton of the building: light gauge steel studs, engineered and cut off-site.',
  whyItMatters: 'Steel will not rot, warp, shrink or attract insects.',
  questionToAsk: 'Ask what the frame is made of and how long the structural warranty lasts.',
  illustration: ILLUSTRATION,
};

const TAGGED_LAYER: BuildLayer = {
  id: 'story-membrane',
  marker: '4',
  name: 'Breather membrane',
  tag: 'Weather layer',
  whatItIs: 'A thin sheet that is waterproof from the outside but lets water vapour escape.',
  whyItMatters: 'It keeps wind-driven rain off the structure while the wall breathes.',
  questionToAsk: 'Ask whether there is a breather membrane.',
  illustration: ILLUSTRATION,
};

const OPTION_LAYER: BuildLayer = {
  id: 'story-cladding',
  marker: '1A',
  name: 'Composite cladding',
  tag: 'Outer finish',
  whatItIs: 'Durable composite boards fixed to battens over the insulation.',
  whyItMatters: 'Composite needs no staining or oiling, and it will not rot.',
  questionToAsk: 'Ask what upkeep the cladding needs.',
  illustration: ILLUSTRATION,
  optionGroup: { groupId: 'story-outer-finish', chip: 'choose 1A or 1B' },
};

/* =============================================================================
   META CONFIGURATION
   ============================================================================= */

const meta: Meta<typeof LayerCard> = {
  title: 'Components/LayerCard',
  component: LayerCard,
  parameters: {
    /*
     * Accessibility violations fail the story test run for this component
     * (specs/014-info-page/implementation-script.md, section "Worklist",
     * task T23); the project default in .storybook/preview.ts only reports them.
     */
    a11y: { test: 'error' },
    layout: 'padded',
  },
  tags: ['autodocs'],
  args: {
    layer: PLAIN_LAYER,
    isCurrent: false,
  },
};

export default meta;
type Story = StoryObj<typeof LayerCard>;

/* =============================================================================
   STORIES
   ============================================================================= */

/** A layer with a thickness, shown as '90mm'. */
export const PlainLayer: Story = {};

/** A layer without a thickness, shown with its tag. */
export const TaggedLayer: Story = {
  args: { layer: TAGGED_LAYER },
};

/** An A/B finish option: the tag followed by the option note. */
export const OptionLayer: Story = {
  args: { layer: OPTION_LAYER },
};

/** The layer currently being read. */
export const Current: Story = {
  args: { isCurrent: true },
};
