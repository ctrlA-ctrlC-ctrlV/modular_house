/**
 * scroll-container.ts tests
 * =============================================================================
 *
 * PURPOSE:
 * Asserts how the explorer finds the element that scrolls the page, and how
 * it moves that element: the nearest ancestor that scrolls its own overflow,
 * or the window when no ancestor does.
 *
 * FIXTURES:
 * A fixed-position box with `overflow-y: auto` reproduces the site layout, in
 * which `html` and `body` have `overflow: hidden` and the page scrolls inside
 * a full-height container (specs/014-info-page/T23-responsive-a11y/
 * change-log.md, section "Open for the owner").
 *
 * =============================================================================
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { findScrollContainer, getScrollTop, scrollContainerBy } from './scroll-container';

/** Elements appended by a test, removed after it. */
const mounted: HTMLElement[] = [];

/** Appends an element to the body for the duration of one test. */
function mount<T extends HTMLElement>(element: T): T {
  document.body.appendChild(element);
  mounted.push(element);
  return element;
}

/** Builds a 300px-tall box with the given overflow, holding a child of the given height. */
function box(overflowY: string, contentHeight: number): { container: HTMLDivElement; child: HTMLDivElement } {
  const container = document.createElement('div');
  container.style.cssText = `position: fixed; inset: 0 auto auto 0; width: 300px; height: 300px; overflow-y: ${overflowY};`;
  const child = document.createElement('div');
  child.style.height = `${contentHeight}px`;
  container.appendChild(child);
  mount(container);
  return { container, child };
}

afterEach(() => {
  mounted.splice(0).forEach((element) => element.remove());
  vi.restoreAllMocks();
});

describe('findScrollContainer', () => {
  it('returns null for an element in normal page flow, so the window scrolls', () => {
    const element = mount(document.createElement('div'));
    expect(findScrollContainer(element)).toBeNull();
  });

  it('returns null for no element', () => {
    expect(findScrollContainer(null)).toBeNull();
  });

  it.each(['auto', 'scroll'])('returns the nearest overflowing ancestor with overflow-y %s', (overflowY) => {
    const { container, child } = box(overflowY, 2000);
    const inner = document.createElement('p');
    child.appendChild(inner);

    expect(findScrollContainer(inner)).toBe(container);
  });

  it('skips an ancestor whose content fits, since it has nothing to scroll', () => {
    const { child } = box('auto', 100);
    expect(findScrollContainer(child)).toBeNull();
  });

  it('returns an ancestor styled to scroll whose content fits when overflow is not required', () => {
    const { container, child } = box('auto', 100);
    expect(findScrollContainer(child, { requireOverflow: false })).toBe(container);
  });

  it('skips an ancestor that clips its overflow without scrolling', () => {
    const { child } = box('hidden', 2000);
    expect(findScrollContainer(child)).toBeNull();
  });
});

describe('scrollContainerBy and getScrollTop', () => {
  it('moves a container by the given distance, without smooth scrolling', () => {
    const { container } = box('auto', 2000);
    container.scrollTop = 100;
    /* Set after the start position, so that only the helper's own scroll could animate. */
    container.style.scrollBehavior = 'smooth';

    scrollContainerBy(container, 250);

    expect(container.scrollTop).toBe(350);
    expect(getScrollTop(container)).toBe(350);
  });

  it('scrolls the window with an instant scrollTo when there is no container', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);

    scrollContainerBy(null, 120);

    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ top: window.scrollY + 120, behavior: 'instant' });
    expect(getScrollTop(null)).toBe(window.scrollY);
  });
});
