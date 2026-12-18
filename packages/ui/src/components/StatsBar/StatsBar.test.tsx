/**
 * StatsBar Tests
 * =============================================================================
 *
 * PURPOSE:
 * Covers the background variants of StatsBar, including the `'dark'` member
 * added to `StatsBarBackground` for the stat strip of the How We Build page
 * (specs/014-info-page/implementation-script.md, section "Worklist", task T17;
 * specs/014-info-page/design/README.md, section "Page copy outside
 * `content.js`", Stats, "tone dark").
 *
 * The regression cases pin the markup of the existing callers, which pass no
 * background or `'secondary'` (apps/web/src/routes/About.tsx), so the new
 * union member is proven to be additive only.
 *
 * Tests run in Chromium (Vitest browser mode), so computed colours reflect
 * the real stylesheet.
 *
 * =============================================================================
 */

import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup, screen } from '@testing-library/react';
import { StatsBar, type StatItem } from './StatsBar';

/** Four generic stats, matching the component's balanced four-column layout. */
const STATS: StatItem[] = [
  { id: 'projects', value: '50+', label: 'Projects completed' },
  { id: 'years', value: '12', label: 'Years of experience' },
  { id: 'rating', value: '4.9', label: 'Average rating' },
  { id: 'energy', value: 'A1', label: 'Energy rating' },
];

/** Returns the root `<section>` rendered by StatsBar. */
function getRoot(container: HTMLElement): HTMLElement {
  const root = container.querySelector('section.stats-bar');
  if (!(root instanceof HTMLElement)) {
    throw new Error('StatsBar root section not found');
  }
  return root;
}

/** Returns the first element matching `selector` inside `root`. */
function getElement(root: HTMLElement, selector: string): HTMLElement {
  const element = root.querySelector(selector);
  if (!(element instanceof HTMLElement)) {
    throw new Error(`${selector} not found`);
  }
  return element;
}

describe('StatsBar background variants', () => {
  afterEach(() => {
    cleanup();
  });

  it('keeps the secondary background as the default and renders the same markup as passing it', () => {
    const withoutProp = render(<StatsBar stats={STATS} />);
    const markupWithoutProp = withoutProp.container.innerHTML;
    expect(getRoot(withoutProp.container).className).toBe('stats-bar stats-bar--bg-secondary');
    withoutProp.unmount();

    const withSecondary = render(<StatsBar stats={STATS} backgroundColor="secondary" />);
    expect(withSecondary.container.innerHTML).toBe(markupWithoutProp);
  });

  it('applies the primary modifier for the primary background', () => {
    const { container } = render(<StatsBar stats={STATS} backgroundColor="primary" />);
    expect(getRoot(container).className).toBe('stats-bar stats-bar--bg-primary');
  });

  it('applies the dark modifier and still lists every stat', () => {
    const { container } = render(<StatsBar stats={STATS} backgroundColor="dark" />);

    expect(getRoot(container).className).toBe('stats-bar stats-bar--bg-dark');
    expect(screen.getAllByRole('listitem')).toHaveLength(STATS.length);
    expect(screen.getByText('Projects completed')).toBeTruthy();
  });

  it('paints the dark variant with a near-black background and light labels', () => {
    const { container } = render(<StatsBar stats={STATS} backgroundColor="dark" />);
    const root = getRoot(container);

    // Canvas `--night` (#0a0d0e) and `--on-panel-muted` (#b8bcc4) fallbacks.
    expect(getComputedStyle(root).backgroundColor).toBe('rgb(10, 13, 14)');
    expect(getComputedStyle(getElement(root, '.stats-bar__label')).color).toBe('rgb(184, 188, 196)');
    // Values use the dark-theme accent text colour (#c26536).
    expect(getComputedStyle(getElement(root, '.stats-bar__value')).color).toBe('rgb(194, 101, 54)');
  });

  it('leaves the light variants on the brand label colour token', () => {
    const { container } = render(<StatsBar stats={STATS} backgroundColor="primary" />);
    const label = getElement(getRoot(container), '.stats-bar__label');

    expect(getComputedStyle(label).color).not.toBe('rgb(184, 188, 196)');
  });
});
