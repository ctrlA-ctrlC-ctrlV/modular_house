/**
 * Scroll container helpers
 * =============================================================================
 *
 * PURPOSE:
 * Finds and moves the element that scrolls the page around the explorer. A
 * page may scroll the window, or, as the Modular House site does, set
 * `overflow: hidden` on `html` and `body` and scroll a full-height container
 * (`div.theme-template`). `window.scrollTo` and window scroll events do
 * nothing in the second layout, so the explorer resolves the real scroller
 * before it jumps, and listens to that scroller's scroll events.
 *
 * RESOLUTION RULE:
 * The scroll container of an element is its nearest ancestor whose computed
 * `overflow-y` is `auto` or `scroll` and whose content is taller than its box.
 * `null` stands for the window (the document scrolling element). An ancestor
 * whose content fits is skipped: it scrolls nothing, so the page scroll is
 * further out.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.2 New components", LayerExplorer
 * (tab change returns to the panel top); specs/014-info-page/
 * T23-responsive-a11y/change-log.md, section "Open for the owner".
 *
 * =============================================================================
 */

/** `overflow-y` values with which an element scrolls its own content. */
const SCROLLING_OVERFLOW = /^(auto|scroll|overlay)$/;

/**
 * Returns the nearest ancestor of `element` that scrolls its overflowing
 * content, or `null` when the window scrolls the page (or no element is
 * given).
 *
 * @param element - Element inside the page, typically the explorer root.
 */
export function findScrollContainer(element: Element | null): HTMLElement | null {
  let candidate = element?.parentElement ?? null;
  while (candidate && candidate !== document.body && candidate !== document.documentElement) {
    if (
      SCROLLING_OVERFLOW.test(getComputedStyle(candidate).overflowY) &&
      candidate.scrollHeight > candidate.clientHeight
    ) {
      return candidate;
    }
    candidate = candidate.parentElement;
  }
  return null;
}

/**
 * Returns the vertical scroll position of a container, or of the window
 * when `container` is `null`.
 */
export function getScrollTop(container: HTMLElement | null): number {
  return container ? container.scrollTop : window.scrollY;
}

/**
 * Moves a container, or the window when `container` is `null`, by `deltaY`
 * pixels without animation, whatever `scroll-behavior` the page sets.
 *
 * @param container - Scroll container from {@link findScrollContainer}.
 * @param deltaY    - Distance to scroll; positive moves the content up.
 */
export function scrollContainerBy(container: HTMLElement | null, deltaY: number): void {
  const top = getScrollTop(container) + deltaY;
  if (container) {
    container.scrollTo({ top, behavior: 'instant' });
  } else {
    window.scrollTo({ top, behavior: 'instant' });
  }
}
