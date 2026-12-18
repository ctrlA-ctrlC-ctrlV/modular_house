/**
 * BuilderChecklist Storybook Stories
 * =============================================================================
 *
 * PURPOSE:
 * Visual documentation of BuilderChecklist with generic rows (a car dealer's
 * comparison checklist), showing that the component is not tied to the How
 * We Build page that first uses it.
 *
 * STORIES:
 * 1. Default        -- kicker, heading, intro, copy button and table.
 * 2. WithoutKicker  -- the optional kicker left out.
 * 3. CustomLabels   -- other button texts through `labels`.
 * 4. Phone390       -- the stacked label/value layout at 390px.
 *
 * The copy button works in Storybook: `onCopy` is logged in the Actions
 * panel with 'clipboard' or 'fallback'.
 *
 * =============================================================================
 */

import type { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';
import { BuilderChecklist, type ChecklistColumnLabels, type ChecklistRow } from './BuilderChecklist';

/* =============================================================================
   SHARED FIXTURE DATA
   ============================================================================= */

/** Generic comparison rows, unrelated to construction. */
const ROWS: ReadonlyArray<ChecklistRow> = [
  {
    id: 'service-history',
    question: 'Does the car come with a full service history?',
    ourAnswer: 'Yes, stamped and checked against the manufacturer record',
    whyItMatters: 'Missed services can shorten engine life.',
  },
  {
    id: 'warranty',
    question: 'What warranty is included?',
    ourAnswer: '12 months, parts and labour',
    whyItMatters: 'It shows how much the seller trusts the car.',
  },
  {
    id: 'inspection',
    question: 'Has the car passed an independent inspection?',
    ourAnswer: 'Yes, a 120-point inspection before sale',
    whyItMatters: 'Faults found later are yours to pay for.',
  },
];

const COLUMN_LABELS: ChecklistColumnLabels = {
  question: 'Ask any dealer',
  ourAnswer: 'Our answer',
  whyItMatters: 'Why it matters',
};

/** Ids of the viewport presets used here. */
type ViewportPresetId = 'phone390';

/** A Storybook viewport preset. */
interface ViewportPreset {
  name: string;
  styles: { width: string; height: string };
  type: 'desktop' | 'tablet' | 'mobile';
}

/** Phone preset at the width of the design artboard. */
const VIEWPORTS: Readonly<Record<ViewportPresetId, ViewportPreset>> = {
  phone390: { name: 'Phone 390', styles: { width: '390px', height: '844px' }, type: 'mobile' },
};

/* =============================================================================
   META CONFIGURATION
   ============================================================================= */

const meta: Meta<typeof BuilderChecklist> = {
  title: 'Components/BuilderChecklist',
  component: BuilderChecklist,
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
    kicker: 'Compare before you buy',
    heading: 'Questions to ask any dealer',
    intro: 'Used car adverts can look alike. These questions show what you are really buying. Here is how we answer each one.',
    rows: ROWS,
    columnLabels: COLUMN_LABELS,
    onCopy: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof BuilderChecklist>;

/* =============================================================================
   STORIES
   ============================================================================= */

/** The full section with the default button texts. */
export const Default: Story = {};

/** The section without a kicker. */
export const WithoutKicker: Story = {
  args: { kicker: undefined },
};

/** Button texts replaced through `labels`. */
export const CustomLabels: Story = {
  args: { labels: { copy: 'Copy these questions', copied: 'Questions copied' } },
};

/** Phone width: rows stacked into numbered label/value blocks. */
export const Phone390: Story = {
  globals: { viewport: { value: 'phone390', isRotated: false } },
};
