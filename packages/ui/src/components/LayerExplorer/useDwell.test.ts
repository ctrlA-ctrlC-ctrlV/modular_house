/**
 * useDwell Unit Tests
 * =============================================================================
 *
 * PURPOSE:
 * Validates the dwell timer behind the `layer_view` analytics event: the
 * callback fires once per distinct value after the value has stayed unchanged
 * for `ms`, never twice for the same value in one mount, and never after the
 * value changes or the component unmounts.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.3 New hooks", useDwell, and section
 * "5. Analytics" (`layer_view`, 1s, once per layer per page view);
 * specs/014-info-page/implementation-script.md, section "Worklist", task T09.
 *
 * ENVIRONMENT:
 * Vitest fake timers inside the browser test context.
 *
 * =============================================================================
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useDwell } from './useDwell';

/** Dwell time used by every case, matching the `layer_view` threshold. */
const DWELL_MS = 1000;

/** Renders the hook with a changeable value and returns the callback spy. */
function renderDwell(initialValue: string | null) {
  const callback = vi.fn<(value: string) => void>();
  const hook = renderHook(({ value }: { value: string | null }) => useDwell(value, DWELL_MS, callback), {
    initialProps: { value: initialValue },
  });
  return { callback, ...hook };
}

describe('useDwell', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('fires once with the value after it stays unchanged for ms', () => {
    const { callback } = renderDwell('floor-block');

    act(() => {
      vi.advanceTimersByTime(DWELL_MS - 1);
    });
    expect(callback).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith('floor-block');
  });

  it('does not fire for a value that changes before ms has passed', () => {
    const { callback, rerender } = renderDwell('floor-block');

    act(() => {
      vi.advanceTimersByTime(DWELL_MS - 100);
    });
    rerender({ value: 'floor-screed' });
    act(() => {
      vi.advanceTimersByTime(DWELL_MS - 1);
    });
    expect(callback).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith('floor-screed');
  });

  it('does not fire again when a value that already fired returns', () => {
    const { callback, rerender } = renderDwell('floor-block');
    act(() => {
      vi.advanceTimersByTime(DWELL_MS);
    });
    rerender({ value: 'floor-screed' });
    act(() => {
      vi.advanceTimersByTime(DWELL_MS);
    });

    rerender({ value: 'floor-block' });
    act(() => {
      vi.advanceTimersByTime(DWELL_MS * 3);
    });

    expect(callback.mock.calls.map(([value]) => value)).toEqual(['floor-block', 'floor-screed']);
  });

  it('does not fire for null', () => {
    const { callback } = renderDwell(null);

    act(() => {
      vi.advanceTimersByTime(DWELL_MS * 3);
    });

    expect(callback).not.toHaveBeenCalled();
  });

  it('does not fire after unmount', () => {
    const { callback, unmount } = renderDwell('floor-block');

    act(() => {
      vi.advanceTimersByTime(DWELL_MS - 1);
    });
    unmount();
    act(() => {
      vi.advanceTimersByTime(DWELL_MS);
    });

    expect(callback).not.toHaveBeenCalled();
  });

  it('calls the latest callback without restarting the timer', () => {
    const first = vi.fn<(value: string) => void>();
    const second = vi.fn<(value: string) => void>();
    const { rerender } = renderHook(
      ({ callback }: { callback: (value: string) => void }) => useDwell('floor-block', DWELL_MS, callback),
      { initialProps: { callback: first } },
    );

    act(() => {
      vi.advanceTimersByTime(DWELL_MS - 100);
    });
    rerender({ callback: second });
    act(() => {
      vi.advanceTimersByTime(100);
    });

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
