/**
 * SizeQuotePicker Storybook Stories
 * =============================================================================
 *
 * PURPOSE:
 * Visual documentation of SizeQuotePicker with generic sizes and fixture
 * prices (not catalogue prices), at the three design widths.
 *
 * STORIES:
 * 1. Desktop1440   -- copy beside the controls, sizes in two columns.
 * 2. Tablet834     -- copy above the controls, sizes in one row of four.
 * 3. Phone390      -- sizes in two columns, full-width quote button.
 * 4. UnknownDefault -- an unknown `defaultSizeId` falls back to the first size.
 *
 * `onSizePick` and `onQuoteRequest` are logged in the Actions panel.
 *
 * =============================================================================
 */

import type { Meta, StoryObj } from '@storybook/react';
import { fn } from 'storybook/test';
import { SizeQuotePicker, type QuoteSizeOption } from './SizeQuotePicker';

/* =============================================================================
   SHARED FIXTURE DATA
   ============================================================================= */

/** Generic sizes with fixture prices in cents. */
const SIZES: ReadonlyArray<QuoteSizeOption> = [
  { id: 'cabin-12', name: 'The Cabin', areaM2: 12, priceCents: 1_990_000 },
  { id: 'office-20', name: 'The Office', areaM2: 20, priceCents: 2_990_000 },
  { id: 'lodge-30', name: 'The Lodge', areaM2: 30, priceCents: 3_990_000 },
  { id: 'annex-40', name: 'The Annex', areaM2: 40, priceCents: 4_990_000 },
];

/** Whole-euro price formatter used by the stories. */
const EURO = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

/** Ids of the viewport presets. */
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

const meta: Meta<typeof SizeQuotePicker> = {
  title: 'Components/SizeQuotePicker',
  component: SizeQuotePicker,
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
    kicker: 'Ready when you are',
    heading: 'Pick a size and we will send you a free quote',
    copy: 'Every size is built the same way. Prefer to talk it through? Call us on',
    phone: { display: '+353 1 234 5678', href: 'tel:+35312345678' },
    groupLabel: 'Room size',
    sizes: SIZES,
    defaultSizeId: 'office-20',
    formatPrice: (cents: number) => EURO.format(cents / 100),
    ctaLabel: 'Get a Free Quote',
    onSizePick: fn(),
    onQuoteRequest: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof SizeQuotePicker>;

/** Builds a story at a viewport preset. */
function atViewport(viewport: ViewportPresetId): Story {
  return { globals: { viewport: { value: viewport, isRotated: false } } };
}

/* =============================================================================
   STORIES
   ============================================================================= */

export const Desktop1440: Story = atViewport('desktop1440');

export const Tablet834: Story = atViewport('tablet834');

export const Phone390: Story = atViewport('phone390');

/** An unknown default id: the first size is pressed. */
export const UnknownDefault: Story = {
  args: { defaultSizeId: 'no-such-size' },
};
