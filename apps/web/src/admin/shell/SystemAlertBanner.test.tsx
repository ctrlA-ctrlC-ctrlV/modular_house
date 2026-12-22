/**
 * SystemAlertBanner and loadActiveSystemAlerts tests (email-delivery task E10).
 * =============================================================================
 *
 * PURPOSE:
 * Verifies that the admin shell banner tells every admin, in plain language,
 * that email delivery is failing while an alert is active, and that it stays
 * out of the way otherwise.
 *
 * COVERAGE:
 * - Renders the outage sentence and the last successful send time, with
 *   `role="alert"` and no dismiss control, when an alert is active.
 * - Renders nothing when the list is empty.
 * - Renders nothing, and logs, when loading fails.
 * - Refreshes on its polling interval, so the banner appears and clears
 *   without a page reload.
 * - `loadActiveSystemAlerts` calls the endpoint through the admin API client,
 *   validates the response and rejects on a non-2xx status or a malformed
 *   body.
 *
 * ISOLATION:
 * The banner receives a stub loader; the loader test mocks the admin API
 * client at its module boundary. No network request is made.
 *
 * =============================================================================
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, render, screen } from '@testing-library/react';

import { apiClient } from '../auth/apiClient.js';
import {
  SystemAlertBanner,
  formatLastSuccessfulSend,
  loadActiveSystemAlerts,
  type ActiveSystemAlert,
} from './SystemAlertBanner.js';

vi.mock('../auth/apiClient.js', () => ({
  apiClient: { fetch: vi.fn() },
}));

const mockFetch = vi.mocked(apiClient.fetch);

/** Active email delivery alert, as the API serves it. */
const EMAIL_ALERT: ActiveSystemAlert = {
  id: '0d4b8b0e-7c4f-4b7a-9a43-2f1f6a0c1d11',
  kind: 'email-delivery',
  message: 'Email delivery is failing. Quote notifications may not be reaching the team.',
  raisedAt: '2026-12-22T10:00:00.000Z',
  lastSuccessAt: '2026-12-22T09:00:00.000Z',
};

/** Lets pending promise callbacks and the resulting state updates settle. */
async function settle(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
  });
}

afterEach(() => {
  vi.useRealTimers();
  mockFetch.mockReset();
});

// ---------------------------------------------------------------------------
// SystemAlertBanner
// ---------------------------------------------------------------------------

describe('SystemAlertBanner', () => {
  it('shows the outage and the last successful send while an alert is active', async () => {
    render(<SystemAlertBanner loadAlerts={async () => [EMAIL_ALERT]} />);
    await settle();

    const banner = screen.getByRole('alert');
    expect(banner).toHaveTextContent(
      'Email delivery is failing. Quote notifications may not be reaching the team. ' +
        `Last successful send: ${formatLastSuccessfulSend(EMAIL_ALERT.lastSuccessAt)}.`
    );
    // Dismiss-free: the banner stays until the condition is resolved.
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows no technical error text', async () => {
    render(<SystemAlertBanner loadAlerts={async () => [EMAIL_ALERT]} />);
    await settle();

    expect(screen.getByRole('alert').textContent).not.toMatch(/SMTP|EAUTH|ECONN|535|error/i);
  });

  it('says when no successful send is on record', async () => {
    render(<SystemAlertBanner loadAlerts={async () => [{ ...EMAIL_ALERT, lastSuccessAt: null }]} />);
    await settle();

    expect(screen.getByRole('alert')).toHaveTextContent('Last successful send: not recorded.');
  });

  it('renders nothing when no alert is active', async () => {
    const { container } = render(<SystemAlertBanner loadAlerts={async () => []} />);
    await settle();

    expect(screen.queryByRole('alert')).toBeNull();
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing and logs when loading fails', async () => {
    const failure = new Error('network down');
    const onLoadError = vi.fn();
    const { container } = render(
      <SystemAlertBanner
        loadAlerts={async () => {
          throw failure;
        }}
        onLoadError={onLoadError}
      />
    );
    await settle();

    expect(container).toBeEmptyDOMElement();
    expect(onLoadError).toHaveBeenCalledWith(failure);
  });

  it('logs a failed load to the console by default', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <SystemAlertBanner
        loadAlerts={async () => {
          throw new Error('network down');
        }}
      />
    );
    await settle();

    expect(consoleError).toHaveBeenCalledTimes(1);
    consoleError.mockRestore();
  });

  it('refreshes on its polling interval', async () => {
    vi.useFakeTimers();
    const responses: ActiveSystemAlert[][] = [[], [EMAIL_ALERT], []];
    const loadAlerts = vi.fn(async () => responses.shift() ?? []);

    render(<SystemAlertBanner loadAlerts={loadAlerts} pollIntervalMs={1000} />);
    await settle();
    expect(screen.queryByRole('alert')).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(screen.getByRole('alert')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(loadAlerts).toHaveBeenCalledTimes(3);
  });

  it('hides a showing banner when a later refresh fails', async () => {
    vi.useFakeTimers();
    const failure = new Error('network down');
    const onLoadError = vi.fn();
    const loadAlerts = vi
      .fn<() => Promise<ActiveSystemAlert[]>>()
      .mockResolvedValueOnce([EMAIL_ALERT])
      .mockRejectedValueOnce(failure);

    render(<SystemAlertBanner loadAlerts={loadAlerts} pollIntervalMs={1000} onLoadError={onLoadError} />);
    await settle();
    expect(screen.getByRole('alert')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(onLoadError).toHaveBeenCalledWith(failure);
  });

  it('shows the message of another alert kind as it is, without the email suffix', async () => {
    const otherAlert: ActiveSystemAlert = {
      ...EMAIL_ALERT,
      id: '6f0e3c1a-2b7d-4f1e-8c55-0a9d3e2b4c71',
      kind: 'storage',
      message: 'Image uploads are failing.',
    };
    render(<SystemAlertBanner loadAlerts={async () => [otherAlert]} />);
    await settle();

    expect(screen.getByRole('alert').textContent).toBe('Image uploads are failing.');
  });
});

// ---------------------------------------------------------------------------
// loadActiveSystemAlerts
// ---------------------------------------------------------------------------

describe('loadActiveSystemAlerts', () => {
  it('reads the active alerts from the admin API', async () => {
    mockFetch.mockResolvedValue(new Response(JSON.stringify({ alerts: [EMAIL_ALERT] }), { status: 200 }));

    await expect(loadActiveSystemAlerts()).resolves.toEqual([EMAIL_ALERT]);
    expect(mockFetch).toHaveBeenCalledWith('/admin/system-alerts/active');
  });

  it('rejects on a non-2xx response', async () => {
    mockFetch.mockResolvedValue(new Response(null, { status: 401 }));

    await expect(loadActiveSystemAlerts()).rejects.toThrow('status 401');
  });

  it('rejects a malformed response body', async () => {
    mockFetch.mockResolvedValue(
      new Response(JSON.stringify({ alerts: [{ id: 1, message: null }] }), { status: 200 })
    );

    await expect(loadActiveSystemAlerts()).rejects.toThrow('unexpected shape');
  });
});
