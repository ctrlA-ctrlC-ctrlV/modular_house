/**
 * useDwell Hook
 * =============================================================================
 *
 * PURPOSE:
 * Reports a value once it has stayed unchanged for a given time. The layer
 * explorer uses it to report that a reader has dwelt on a layer for one
 * second (`layer_view`, specs/014-info-page/plan.md, section "5.
 * Analytics"), but the hook is generic: any string value and any duration.
 *
 * BEHAVIOUR:
 * - A timer starts whenever `value` changes to a non-null value that has not
 *   fired yet; a change before `ms` cancels it.
 * - Each distinct value fires at most once per mount, so returning to a layer
 *   does not report it again ("once per layer per page view").
 * - The timer is cleared on unmount; no callback runs afterwards.
 * - The latest `callback` is called, but replacing it does not restart the
 *   timer, so an inline arrow function from the parent is safe.
 *
 * SSR:
 * Timers are only created in an effect, so server rendering does nothing.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.3 New hooks", useDwell;
 * specs/014-info-page/implementation-script.md, section "Worklist", task T09.
 *
 * =============================================================================
 */

import { useEffect, useRef } from 'react';

/** Receives a value that stayed unchanged for the dwell time. */
export type UseDwellCallback<T extends string> = (value: T) => void;

/**
 * Calls `callback` once per distinct value, after that value has stayed
 * unchanged for `ms` milliseconds.
 *
 * @param value - Value to watch; `null` means nothing to report.
 * @param ms - Dwell time in milliseconds.
 * @param callback - Receives the value when the dwell time is reached.
 */
export function useDwell<T extends string>(value: T | null, ms: number, callback: UseDwellCallback<T>): void {
  /** Latest callback, read when the timer fires. */
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  /** Values that have already fired during this mount. */
  const firedRef = useRef<Set<T>>(new Set());

  useEffect(() => {
    if (value === null || firedRef.current.has(value)) {
      return undefined;
    }
    const timer = setTimeout(() => {
      firedRef.current.add(value);
      callbackRef.current(value);
    }, ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
}
