/**
 * LayerTabs Storybook Stories
 * =============================================================================
 *
 * PURPOSE:
 * Visual documentation of the LayerTabs component: three one-word tabs with
 * the selected state, and an interactive story whose selection follows
 * clicks and the keyboard.
 *
 * STORIES:
 * 1. WallSelected -- static, the second tab selected.
 * 2. Interactive  -- selection held in story state.
 * 3. Phone        -- the same tabs in a phone viewport (48px tall tabs).
 *
 * =============================================================================
 */

import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { LayerTabs, type LayerTabItem } from './LayerTabs';
import type { BuildPartId } from '../LayerExplorer/layer-explorer.types';

/* =============================================================================
   SHARED FIXTURE DATA
   ============================================================================= */

/** Generic three-part build-up; every tab controls the same panel. */
const TABS: ReadonlyArray<LayerTabItem> = [
  { id: 'foundation', label: 'Foundation', controlsId: 'story-layer-panel' },
  { id: 'wall', label: 'Wall', controlsId: 'story-layer-panel' },
  { id: 'roof', label: 'Roof', controlsId: 'story-layer-panel' },
];

/** Logs the selected id to the browser console; stories have no page to update. */
const logSelect = (partId: BuildPartId): void => {
  console.info('LayerTabs onSelect', partId);
};

/* =============================================================================
   META CONFIGURATION
   ============================================================================= */

const meta: Meta<typeof LayerTabs> = {
  title: 'Components/LayerTabs',
  component: LayerTabs,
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
    tabs: TABS,
    activeId: 'wall',
    ariaLabel: 'Part of the building',
    onSelect: logSelect,
  },
  /*
   * Every tab names `story-layer-panel` in `aria-controls`, so the story
   * renders that tab panel beside the tabs; without it the reference would be
   * dangling (axe rule aria-valid-attr-value). The panel is labelled by the
   * selected tab, as in LayerExplorer.
   */
  render: (args) => (
    <div>
      <LayerTabs {...args} />
      <p id="story-layer-panel" role="tabpanel" aria-labelledby={`story-layer-panel-tab-${args.activeId}`} style={{ marginTop: 16 }}>
        Selected part: {args.activeId}
      </p>
    </div>
  ),
};

export default meta;
type Story = StoryObj<typeof LayerTabs>;

/* =============================================================================
   STORIES
   ============================================================================= */

/** Static rendering with the Wall tab selected. */
export const WallSelected: Story = {};

/** Holds the selection in story state so clicks and arrow keys change it. */
function InteractiveTabs(): React.ReactElement {
  const [activeId, setActiveId] = useState<BuildPartId>('foundation');
  return (
    <div>
      <LayerTabs tabs={TABS} activeId={activeId} onSelect={setActiveId} ariaLabel="Part of the building" />
      <p id="story-layer-panel" role="tabpanel" aria-labelledby={`story-layer-panel-tab-${activeId}`} style={{ marginTop: 16 }}>
        Selected part: {activeId}
      </p>
    </div>
  );
}

/** Selection follows clicks and the keyboard (Left, Right, Home, End). */
export const Interactive: Story = {
  render: () => <InteractiveTabs />,
};

/**
 * Phone viewport: tabs are 48px tall at 640px and below. The tab height is
 * set by a viewport media query, so the story selects a phone viewport through
 * the Storybook 9+ `globals.viewport` API rather than narrowing a container.
 */
export const Phone: Story = {
  globals: {
    viewport: { value: 'mobile1', isRotated: false },
  },
};
