/**
 * Typed Google Analytics event adapter
 * =============================================================================
 *
 * PURPOSE:
 * The single entry point through which page code sends custom Google
 * Analytics events. Each event name is bound to one payload interface, so a
 * call with an unknown name or a mismatched payload fails to compile, and
 * every call is gated on the visitor's analytics consent.
 *
 * LAYOUT:
 * Section 1 -- Payload interfaces, one per event of the plan's event table
 * Section 2 -- AnalyticsEventMap, the name-to-payload registry
 * Section 3 -- trackEvent, the consent-gated sender
 *
 * ARCHITECTURE:
 * - Consent: `hasAnalyticsConsent()` from consent.ts is read at call time,
 *   not cached, so a choice made in the cookie banner after page load applies
 *   to the next event without a reload. Without consent nothing is sent.
 * - Transport: events are forwarded as `window.gtag('event', name, params)`,
 *   the function GoogleTag.tsx installs once consent is granted. When
 *   `window` is absent (server-side evaluation) or `window.gtag` has not been
 *   installed (tag script not loaded, prerender, ad blocker), the call is a
 *   silent no-op: analytics must never break the page.
 * - Isolation: UI components in @modular-house/ui do not import this module.
 *   They expose optional callback props, and the page passes thin wrappers
 *   that call `trackEvent` (specs/014-info-page/plan.md, section "Design
 *   Principles", item 1).
 *
 * EXTENSION POINTS:
 * - A new event is one payload interface plus one entry in
 *   AnalyticsEventMap; `trackEvent` itself does not change (Open-Closed).
 *
 * SOURCES:
 * - specs/014-info-page/plan.md, section "5. Analytics" (event table).
 * - specs/014-info-page/implementation-script.md, section "Worklist",
 *   task T21.
 *
 * =============================================================================
 */

import { hasAnalyticsConsent } from './consent';

/* =============================================================================
   SECTION 1: PAYLOAD INTERFACES
   =============================================================================
   Identifiers are the data ids used on the page (part ids such as 'wall',
   layer ids such as 'roof-epdm', size ids such as 'studio-25'), not display
   labels, so reports stay stable when copy changes.
   ============================================================================= */

/** Payload of `tab_view`, sent when the reader selects another explorer tab. */
export interface TabViewEventParams {
  /** Id of the part whose tab became active. */
  tab: string;
}

/** Payload of `layer_view`, sent once per layer after it stays current for one second. */
export interface LayerViewEventParams {
  /** Id of the part being explored. */
  tab: string;
  /** Id of the layer that stayed current. */
  layer: string;
}

/** Payload of `reached_end`, sent when the last layer of a part becomes current. */
export interface ReachedEndEventParams {
  /** Id of the part whose last layer was reached. */
  tab: string;
}

/** Payload of `size_pick`, sent when the reader picks a room size. */
export interface SizePickEventParams {
  /** Id of the picked size. */
  size: string;
}

/** Payload of `quote_click`, sent when the reader presses "Get a Free Quote". */
export interface QuoteClickEventParams {
  /** Id of the size the quote was requested for. */
  size: string;
}

/**
 * Payload of `checklist_copy`, sent when the builder checklist is copied.
 * The event carries no parameters; `Record<string, never>` admits only the
 * empty object literal.
 */
export type ChecklistCopyEventParams = Record<string, never>;

/* =============================================================================
   SECTION 2: EVENT REGISTRY
   ============================================================================= */

/**
 * Maps each custom event name to its payload type. The keys are the event
 * names reported to Google Analytics, exactly as listed in plan section
 * "5. Analytics".
 */
export interface AnalyticsEventMap {
  tab_view: TabViewEventParams;
  layer_view: LayerViewEventParams;
  reached_end: ReachedEndEventParams;
  size_pick: SizePickEventParams;
  quote_click: QuoteClickEventParams;
  checklist_copy: ChecklistCopyEventParams;
}

/** Union of every event name accepted by {@link trackEvent}. */
export type AnalyticsEventName = keyof AnalyticsEventMap;

/* =============================================================================
   SECTION 3: SENDER
   ============================================================================= */

/**
 * Sends one custom event to Google Analytics when the visitor has granted
 * analytics consent and the Google tag is loaded; otherwise does nothing.
 *
 * The generic parameter ties `params` to `name`, so
 * `trackEvent('size_pick', { tab: 'wall' })` is a compile error.
 *
 * The check is exact only for a literal event name. When `name` is typed as
 * a union of names, `K` widens to that union and any payload of the union's
 * members is accepted; callers therefore pass event names as literals.
 *
 * @param name   Event name, one of the keys of {@link AnalyticsEventMap}.
 * @param params Payload for that event, forwarded to `gtag` unchanged.
 */
export function trackEvent<K extends AnalyticsEventName>(name: K, params: AnalyticsEventMap[K]): void {
  /* No browser globals during server-side evaluation. */
  if (typeof window === 'undefined') {
    return;
  }

  /* Default-deny: only an explicit "Accept All" choice allows sending. */
  if (!hasAnalyticsConsent()) {
    return;
  }

  /*
   * `Window['gtag']` is declared as always present, but it exists only after
   * GoogleTag.tsx has run; the runtime check guards against the declaration.
   */
  if (typeof window.gtag !== 'function') {
    return;
  }

  window.gtag('event', name, params);
}
