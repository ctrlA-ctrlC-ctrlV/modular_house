/**
 * LayerTabs Unit Tests
 * =============================================================================
 *
 * PURPOSE:
 * Validates the WAI-ARIA tabs pattern implemented by `LayerTabs`: roles and
 * states, the roving tab index, the keyboard model (Left/Right with wrapping,
 * Home/End, selection follows focus) and the tab height at desktop and phone
 * widths.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.2 New components", LayerTabs, and
 * section "3.4 Responsive layout" (tabs 52px, 48px on phone);
 * specs/014-info-page/implementation-script.md, section "Worklist", task T07.
 *
 * ENVIRONMENT:
 * Vitest browser mode (Playwright, Chromium). `page.viewport` resizes the
 * test iframe so the component's media query applies.
 *
 * =============================================================================
 */

import { describe, it, expect, afterEach, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { LayerTabs, getLayerTabId, type LayerTabItem } from './LayerTabs';
import type { BuildPartId } from '../LayerExplorer/layer-explorer.types';

/** Three tabs matching the How We Build parts. */
const TABS: ReadonlyArray<LayerTabItem> = [
  { id: 'foundation', label: 'Foundation', controlsId: 'explorer-panel' },
  { id: 'wall', label: 'Wall', controlsId: 'explorer-panel' },
  { id: 'roof', label: 'Roof', controlsId: 'explorer-panel' },
];

/** Key cases: key, starting tab id, expected tab id, expected tab name. */
const KEY_CASES: ReadonlyArray<readonly [string, BuildPartId, BuildPartId, string]> = [
  ['ArrowRight', 'foundation', 'wall', 'Wall'],
  ['ArrowLeft', 'wall', 'foundation', 'Foundation'],
  ['Home', 'roof', 'foundation', 'Foundation'],
  ['End', 'foundation', 'roof', 'Roof'],
];

/** Renders the tabs with the given active id and a spy for `onSelect`. */
function renderTabs(activeId: BuildPartId = 'foundation') {
  const onSelect = vi.fn<(partId: BuildPartId) => void>();
  render(<LayerTabs tabs={TABS} activeId={activeId} onSelect={onSelect} ariaLabel="Part of the building" />);
  return { onSelect };
}

/** Returns the tab button with the given accessible name. */
function getTab(name: string): HTMLElement {
  return screen.getByRole('tab', { name });
}

describe('LayerTabs', () => {
  afterEach(async () => {
    cleanup();
    await page.viewport(1440, 900);
  });

  it('renders a labelled tablist of tabs with selection and control attributes', () => {
    renderTabs('wall');

    const tablist = screen.getByRole('tablist', { name: 'Part of the building' });
    expect(tablist).toBeDefined();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(getTab('Wall').getAttribute('aria-selected')).toBe('true');
    expect(getTab('Foundation').getAttribute('aria-selected')).toBe('false');
    expect(getTab('Roof').getAttribute('aria-controls')).toBe('explorer-panel');
    expect(getTab('Wall').getAttribute('type')).toBe('button');
  });

  it('gives only the active tab tabIndex 0', () => {
    renderTabs('roof');

    expect(getTab('Roof').tabIndex).toBe(0);
    expect(getTab('Foundation').tabIndex).toBe(-1);
    expect(getTab('Wall').tabIndex).toBe(-1);
  });

  it('selects a tab on click', () => {
    const { onSelect } = renderTabs('foundation');

    fireEvent.click(getTab('Roof'));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('roof');
  });

  it.each(KEY_CASES)('moves focus and selects with %s from %s', (key, fromId, toId, toName) => {
    const fromName = TABS.find((tab) => tab.id === fromId)?.label ?? '';
    const { onSelect } = renderTabs(fromId);
    getTab(fromName).focus();

    fireEvent.keyDown(getTab(fromName), { key });

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(toId);
    expect(document.activeElement).toBe(getTab(toName));
  });

  it('wraps from the last tab to the first and from the first to the last', () => {
    const { onSelect } = renderTabs('roof');
    getTab('Roof').focus();
    fireEvent.keyDown(getTab('Roof'), { key: 'ArrowRight' });
    expect(onSelect).toHaveBeenLastCalledWith('foundation');
    expect(document.activeElement).toBe(getTab('Foundation'));

    cleanup();
    const second = renderTabs('foundation');
    getTab('Foundation').focus();
    fireEvent.keyDown(getTab('Foundation'), { key: 'ArrowLeft' });
    expect(second.onSelect).toHaveBeenLastCalledWith('roof');
    expect(document.activeElement).toBe(getTab('Roof'));
  });

  it('prevents the default scroll for handled keys only', () => {
    renderTabs('wall');
    getTab('Wall').focus();

    // fireEvent returns false when a handler called preventDefault.
    expect(fireEvent.keyDown(getTab('Wall'), { key: 'ArrowRight' })).toBe(false);
    expect(fireEvent.keyDown(getTab('Wall'), { key: 'ArrowDown' })).toBe(true);
  });

  it('gives each tab a stable id derived from the controlled element and the part id', () => {
    renderTabs('wall');

    expect(getTab('Wall').id).toBe(getLayerTabId('explorer-panel', 'wall'));
    expect(getLayerTabId('explorer-panel', 'wall')).toBe('explorer-panel-tab-wall');
  });

  it('keeps the first tab reachable when activeId matches no tab', () => {
    renderTabs('windows');

    expect(getTab('Foundation').tabIndex).toBe(0);
    expect(screen.getAllByRole('tab').filter((tab) => tab.tabIndex === 0)).toHaveLength(1);
    expect(getTab('Foundation').getAttribute('aria-selected')).toBe('false');
  });

  it.each([320, 360, 390])('fits every label inside its tab at %ipx in a 16px padded container', async (width) => {
    await page.viewport(width, 800);
    render(
      <div style={{ padding: '0 16px' }}>
        <LayerTabs tabs={TABS} activeId="wall" onSelect={vi.fn()} ariaLabel="Part of the building" />
      </div>,
    );

    screen.getAllByRole('tab').forEach((tab) => {
      expect(tab.scrollWidth, tab.textContent ?? '').toBeLessThanOrEqual(tab.clientWidth);
    });
  });

  it('ignores keys outside the tabs keyboard model', () => {
    const { onSelect } = renderTabs('wall');
    getTab('Wall').focus();

    fireEvent.keyDown(getTab('Wall'), { key: 'ArrowDown' });

    expect(onSelect).not.toHaveBeenCalled();
  });

  it('is 52px tall at 1440px and 48px tall at 390px', async () => {
    await page.viewport(1440, 900);
    renderTabs();
    expect(getTab('Wall').getBoundingClientRect().height).toBe(52);

    await page.viewport(390, 844);
    expect(getTab('Wall').getBoundingClientRect().height).toBe(48);
  });

  it('changes the fill colour of the selected tab, not only an underline', () => {
    renderTabs('wall');

    const selected = getComputedStyle(getTab('Wall')).backgroundColor;
    const unselected = getComputedStyle(getTab('Roof')).backgroundColor;
    expect(selected).not.toBe(unselected);
  });
});
