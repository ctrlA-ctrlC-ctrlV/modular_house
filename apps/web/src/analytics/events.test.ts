/**
 * events.ts unit tests (How We Build analytics adapter, task T21).
 * =============================================================================
 *
 * PURPOSE:
 * Asserts the typed Google Analytics event adapter in isolation from the
 * page that uses it:
 *   - Consent gate: `window.gtag` is never called while
 *     `hasAnalyticsConsent()` is false.
 *   - Missing tag: with consent but no `window.gtag` (the tag script has not
 *     loaded, or the page is being prerendered), the call is a silent no-op.
 *   - Delivery: with consent and a loaded tag, the event is forwarded as
 *     `gtag('event', name, params)` with the payload passed through as-is.
 *   - Type contract: each event name accepts only its own payload shape,
 *     checked at compile time by `expectTypeOf` (run by `pnpm typecheck`,
 *     which includes every file under `src/`).
 *
 * TEST DOUBLES:
 * `consent.ts` is replaced by a module mock so each test sets the consent
 * state directly; the cookie handling itself is covered by consent.test.ts.
 * `window.gtag` is a spy typed against the global `Window['gtag']`
 * declaration in src/types/google-analytics.d.ts.
 *
 * SOURCES:
 * - specs/014-info-page/plan.md, section "5. Analytics" (event table).
 * - specs/014-info-page/implementation-script.md, section "Worklist",
 *   task T21.
 *
 * =============================================================================
 */

import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { hasAnalyticsConsent } from './consent';
import { trackEvent, type AnalyticsEventMap, type AnalyticsEventName } from './events';

/* =============================================================================
   SECTION 1: TEST DOUBLES
   ============================================================================= */

vi.mock('./consent', () => ({
  hasAnalyticsConsent: vi.fn(),
}));

/** The mocked consent check, typed against the real function. */
const consentCheck = vi.mocked(hasAnalyticsConsent);

/** Spy standing in for the Google tag, typed against the global declaration. */
const gtagSpy = vi.fn<Window['gtag']>();

/** Installs the spy as `window.gtag`, as the loaded Google tag would. */
function installGtag(): void {
  window.gtag = gtagSpy;
}

/** Removes `window.gtag`, as on a page where the tag script never loaded. */
function removeGtag(): void {
  Reflect.deleteProperty(window, 'gtag');
}

beforeEach(() => {
  consentCheck.mockReset();
  gtagSpy.mockReset();
  installGtag();
});

afterEach(() => {
  removeGtag();
});

/* =============================================================================
   SECTION 2: RUNTIME BEHAVIOUR
   ============================================================================= */

describe('trackEvent', () => {
  it('does not call gtag without analytics consent', () => {
    consentCheck.mockReturnValue(false);

    trackEvent('tab_view', { tab: 'wall' });

    expect(gtagSpy).not.toHaveBeenCalled();
  });

  it('does not throw when window.gtag is undefined', () => {
    consentCheck.mockReturnValue(true);
    removeGtag();

    expect(() => trackEvent('size_pick', { size: 'studio-25' })).not.toThrow();
  });

  it('is a no-op without a window object, as during server-side evaluation', () => {
    consentCheck.mockReturnValue(true);
    vi.stubGlobal('window', undefined);

    try {
      expect(() => trackEvent('tab_view', { tab: 'foundation' })).not.toThrow();
      expect(consentCheck).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
    expect(gtagSpy).not.toHaveBeenCalled();
  });

  it('sends the event name and payload to gtag with consent', () => {
    consentCheck.mockReturnValue(true);

    trackEvent('layer_view', { tab: 'roof', layer: 'roof-epdm' });

    expect(gtagSpy).toHaveBeenCalledTimes(1);
    expect(gtagSpy).toHaveBeenCalledWith('event', 'layer_view', { tab: 'roof', layer: 'roof-epdm' });
  });

  it('sends checklist_copy with an empty payload', () => {
    consentCheck.mockReturnValue(true);

    trackEvent('checklist_copy', {});

    expect(gtagSpy).toHaveBeenCalledWith('event', 'checklist_copy', {});
  });

  it('reads consent at call time, so a choice made after load applies at once', () => {
    consentCheck.mockReturnValueOnce(false).mockReturnValueOnce(true);

    trackEvent('quote_click', { size: 'compact-15' });
    trackEvent('quote_click', { size: 'compact-15' });

    expect(gtagSpy).toHaveBeenCalledTimes(1);
  });
});

/* =============================================================================
   SECTION 3: TYPE CONTRACT
   =============================================================================
   These assertions are evaluated by the TypeScript compiler, not at run
   time: a payload interface that drifts from the plan's event table makes
   `pnpm typecheck` fail. Each negative case states that a wrong payload is
   not assignable to the event's parameter, which is the same check the
   compiler applies to a wrong `trackEvent` call.
   ============================================================================= */

describe('AnalyticsEventMap type contract', () => {
  it('lists exactly the six events of the plan', () => {
    expectTypeOf<AnalyticsEventName>().toEqualTypeOf<
      'tab_view' | 'layer_view' | 'reached_end' | 'size_pick' | 'quote_click' | 'checklist_copy'
    >();
  });

  it('types each payload as the plan describes', () => {
    expectTypeOf<AnalyticsEventMap['tab_view']>().toEqualTypeOf<{ tab: string }>();
    expectTypeOf<AnalyticsEventMap['layer_view']>().toEqualTypeOf<{ tab: string; layer: string }>();
    expectTypeOf<AnalyticsEventMap['reached_end']>().toEqualTypeOf<{ tab: string }>();
    expectTypeOf<AnalyticsEventMap['size_pick']>().toEqualTypeOf<{ size: string }>();
    expectTypeOf<AnalyticsEventMap['quote_click']>().toEqualTypeOf<{ size: string }>();
  });

  it('rejects a payload that belongs to another event', () => {
    expectTypeOf(trackEvent<'size_pick'>).parameter(1).toEqualTypeOf<AnalyticsEventMap['size_pick']>();
    expectTypeOf<{ tab: string }>().not.toExtend<Parameters<typeof trackEvent<'size_pick'>>[1]>();
    expectTypeOf<{ tab: string }>().not.toExtend<Parameters<typeof trackEvent<'layer_view'>>[1]>();
  });

  it('rejects any property on the checklist_copy payload', () => {
    expectTypeOf<{ size: string }>().not.toExtend<AnalyticsEventMap['checklist_copy']>();
  });

  it('rejects an event name outside the map', () => {
    expectTypeOf<'page_view'>().not.toExtend<AnalyticsEventName>();
  });
});
