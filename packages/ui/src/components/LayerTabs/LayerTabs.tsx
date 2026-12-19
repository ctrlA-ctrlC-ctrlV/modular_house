/**
 * LayerTabs Component
 * =============================================================================
 *
 * PURPOSE:
 * A row of large, one-word tabs that switch between the parts of a layered
 * build-up (for example Foundation, Wall, Roof). Designed for readers who are
 * not confident online: big targets, a full colour change on the selected
 * tab, and one interaction before the page is only scrolled.
 *
 * LAYOUT:
 * Equal-width columns, 52px tall (48px at 640px and below).
 *
 * ARCHITECTURE:
 * - Controlled: the parent owns `activeId` and receives `onSelect`.
 * - Data through props only; the component knows nothing about the page,
 *   the URL hash or analytics.
 * - BEM classes with the `layer-tabs` prefix.
 *
 * ACCESSIBILITY (WAI-ARIA Authoring Practices, tabs pattern):
 * - `role="tablist"` with an accessible name; each tab is a
 *   `<button role="tab">` with `aria-selected` and `aria-controls`.
 * - Each tab has a stable id (`getLayerTabId`), so the controlled panel can
 *   name itself with `aria-labelledby`.
 * - Roving tab index: only the selected tab is in the tab sequence; when
 *   `activeId` matches no tab, the first tab takes that place so the list
 *   stays reachable from the keyboard.
 * - ArrowLeft / ArrowRight move to the previous / next tab and wrap at both
 *   ends; Home / End move to the first / last tab.
 * - Selection follows focus: moving focus with the keyboard also selects.
 *
 * EXTENSION POINTS:
 * - More tabs are more entries in `tabs`; the grid adapts its column count.
 * - Visual tokens are component-level custom properties (SECTION 1 of the
 *   stylesheet) and can be overridden by a consumer class.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.2 New components", LayerTabs, and
 * section "3.4 Responsive layout".
 *
 * =============================================================================
 */

import React, { useRef } from 'react';
import type { BuildPartId } from '../LayerExplorer/layer-explorer.types';
import './LayerTabs.css';

/* =============================================================================
   SECTION 1: TYPE DEFINITIONS
   ============================================================================= */

/** One tab of the tab row. */
export interface LayerTabItem {
  /** Part id selected by this tab. */
  id: BuildPartId;
  /** Visible tab label, ideally one word. */
  label: string;
  /** Id of the element this tab controls, written to `aria-controls`. */
  controlsId: string;
}

/** Props of the LayerTabs component. */
export interface LayerTabsProps {
  /** Tabs in display order. */
  tabs: ReadonlyArray<LayerTabItem>;
  /** Id of the selected tab. */
  activeId: BuildPartId;
  /** Called with the part id when a tab is clicked or reached with the keyboard. */
  onSelect: (partId: BuildPartId) => void;
  /** Accessible name of the tab list, e.g. 'Part of the building'. */
  ariaLabel: string;
  /**
   * Optional class name appended to the root element.
   * @default undefined
   */
  className?: string;
}

/* =============================================================================
   SECTION 2: IDS AND KEYBOARD MODEL
   ============================================================================= */

/**
 * Returns the DOM id of a tab: `<controlsId>-tab-<partId>`. Exported so the
 * controlled panel can reference the selected tab with `aria-labelledby`.
 *
 * @param controlsId - Id of the element the tab controls.
 * @param partId - Part id of the tab.
 */
export function getLayerTabId(controlsId: string, partId: BuildPartId): string {
  return `${controlsId}-tab-${partId}`;
}

/**
 * Returns the index of the tab that a key moves to, or null when the key is
 * not part of the tabs keyboard model.
 *
 * @param key - `KeyboardEvent.key` value.
 * @param currentIndex - Index of the tab that has focus.
 * @param count - Number of tabs.
 */
function getTargetIndex(key: string, currentIndex: number, count: number): number | null {
  switch (key) {
    case 'ArrowRight':
      return (currentIndex + 1) % count;
    case 'ArrowLeft':
      return (currentIndex - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

/* =============================================================================
   SECTION 3: COMPONENT IMPLEMENTATION
   ============================================================================= */

/**
 * LayerTabs
 *
 * @param props - Configuration conforming to LayerTabsProps.
 * @returns A `role="tablist"` element with one button per tab.
 */
export const LayerTabs: React.FC<LayerTabsProps> = ({ tabs, activeId, onSelect, ariaLabel, className }) => {
  /** Tab buttons by index, used to move focus with the keyboard. */
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  /** Moves focus to the tab reached by the key and selects it. */
  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number): void => {
    const targetIndex = getTargetIndex(event.key, index, tabs.length);
    if (targetIndex === null) {
      return;
    }
    // Arrow, Home and End keys would otherwise scroll the page.
    event.preventDefault();
    buttonRefs.current[targetIndex]?.focus();
    onSelect(tabs[targetIndex].id);
  };

  const rootClassName = ['layer-tabs', className ?? ''].filter(Boolean).join(' ');

  /**
   * Tab that holds the single tabIndex=0 slot: the selected tab, or the first
   * tab when `activeId` matches none.
   */
  const focusableId = tabs.some((tab) => tab.id === activeId) ? activeId : tabs[0]?.id;

  return (
    <div
      className={rootClassName}
      role="tablist"
      aria-label={ariaLabel}
    >
      {tabs.map((tab, index) => {
        const isSelected = tab.id === activeId;
        return (
          <button
            key={tab.id}
            id={getLayerTabId(tab.controlsId, tab.id)}
            ref={(element) => {
              buttonRefs.current[index] = element;
            }}
            type="button"
            role="tab"
            className={`layer-tabs__tab${isSelected ? ' layer-tabs__tab--selected' : ''}`}
            aria-selected={isSelected}
            aria-controls={tab.controlsId}
            tabIndex={tab.id === focusableId ? 0 : -1}
            onClick={() => onSelect(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
};
