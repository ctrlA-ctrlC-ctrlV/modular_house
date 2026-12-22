/**
 * SystemAlertBanner
 * =============================================================================
 *
 * PURPOSE:
 * Tells every signed-in admin, at the top of each admin page, that email
 * delivery is failing, so that missing quote notifications are noticed the
 * same day (email-delivery task E10; plan.md, section 4, "Admin panel").
 *
 * RESPONSIBILITIES:
 * - Load the active system alerts from `GET /admin/system-alerts/active` on
 *   mount and then on a fixed interval, so the banner appears and clears
 *   without a page reload.
 * - Render one plain-language line per active alert:
 *   "<message> Last successful send: <time>." The server supplies the
 *   message; no technical error text ever reaches the page.
 * - Use `role="alert"` so assistive technology announces the banner, and
 *   offer no dismiss control: the banner lasts as long as the outage.
 * - Render nothing when no alert is active, and nothing (with a console
 *   entry) when the alerts cannot be loaded, so a failing alert endpoint
 *   never blocks the admin panel.
 *
 * COLLABORATORS:
 * - `../auth/apiClient.ts`: authenticated transport (bearer token, silent
 *   refresh).
 * - `apps/api/src/routes/admin/system-alerts.ts`: the endpoint.
 * - `App.tsx` (`AdminShell`): renders the banner as the first child of the
 *   shell's content region, leaving the frozen `AppShell` unchanged.
 *
 * EXTENSION POINTS:
 * - `loadAlerts`, `pollIntervalMs` and `onLoadError` are injectable, so tests
 *   and other hosts replace the transport, the cadence or the logging
 *   without changing the component.
 * - New alert kinds render without change: the line is the server's
 *   message. Only `email-delivery` alerts (`EMAIL_DELIVERY_ALERT_KIND`) add
 *   the time of the last successful send, which applies to that kind alone.
 *
 * =============================================================================
 */
import * as React from 'react';

import { apiClient } from '../auth/apiClient.js';

/**
 * Kind of the email delivery alert; matches `EMAIL_DELIVERY_ALERT_KIND` in
 * `apps/api/src/services/email-health/system-alert-channel.ts`.
 */
const EMAIL_DELIVERY_ALERT_KIND = 'email-delivery';

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

/** Path of the endpoint, relative to the API base URL. */
export const ACTIVE_SYSTEM_ALERTS_PATH = '/admin/system-alerts/active';

/** Refresh period of the banner: one minute keeps it current at negligible cost. */
export const SYSTEM_ALERT_POLL_INTERVAL_MS = 60_000;

/** Active alert, as served by the API. */
export interface ActiveSystemAlert {
  /** Row identifier. */
  id: string;
  /** Condition the alert reports, for example `email-delivery`. */
  kind: string;
  /** Plain-language summary written by the server. */
  message: string;
  /** Time the alert was raised, as an ISO 8601 string. */
  raisedAt: string;
  /** Last successful send known when raised, as an ISO 8601 string, or null. */
  lastSuccessAt: string | null;
}

/** Type guard for one alert in the response body (external input). */
function isActiveSystemAlert(value: unknown): value is ActiveSystemAlert {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate: Record<string, unknown> = { ...value };
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.kind === 'string' &&
    typeof candidate.message === 'string' &&
    typeof candidate.raisedAt === 'string' &&
    (candidate.lastSuccessAt === null || typeof candidate.lastSuccessAt === 'string')
  );
}

/**
 * Fetches the active alerts through the admin API client.
 *
 * @throws Error on a non-2xx response or a body of an unexpected shape.
 */
export async function loadActiveSystemAlerts(): Promise<ActiveSystemAlert[]> {
  const response = await apiClient.fetch(ACTIVE_SYSTEM_ALERTS_PATH);
  if (!response.ok) {
    throw new Error(`System alerts request failed with status ${response.status}`);
  }

  // The body is external input: it is validated before use.
  const body: unknown = await response.json();
  const alerts: unknown =
    typeof body === 'object' && body !== null && 'alerts' in body ? body.alerts : undefined;
  if (!Array.isArray(alerts) || !alerts.every(isActiveSystemAlert)) {
    throw new Error('System alerts response has an unexpected shape');
  }
  return alerts;
}

// ---------------------------------------------------------------------------
// Presentation
// ---------------------------------------------------------------------------

/** Formatter for the last successful send, in the admin team's locale. */
const LAST_SEND_FORMAT = new Intl.DateTimeFormat('en-IE', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

/**
 * Describes the last successful send for the banner, for example
 * `22 Dec 2026, 09:00`, or `not recorded` when the server knows of none.
 */
export function formatLastSuccessfulSend(lastSuccessAt: string | null): string {
  if (lastSuccessAt === null) {
    return 'not recorded';
  }
  const date = new Date(lastSuccessAt);
  return Number.isNaN(date.getTime()) ? 'not recorded' : LAST_SEND_FORMAT.format(date);
}

/** Default handler of a failed load: one console entry, nothing on screen. */
function logLoadError(error: unknown): void {
  console.error('[SystemAlertBanner] Failed to load system alerts', error);
}

interface SystemAlertBannerProps {
  /**
   * Loads the active alerts.
   * @default loadActiveSystemAlerts (the admin API)
   */
  loadAlerts?: () => Promise<ActiveSystemAlert[]>;
  /**
   * Refresh period, in milliseconds.
   * @default SYSTEM_ALERT_POLL_INTERVAL_MS (60000)
   */
  pollIntervalMs?: number;
  /**
   * Receives a failed load; the banner itself shows nothing.
   * @default a `console.error` entry
   */
  onLoadError?: (error: unknown) => void;
}

/** Banner listing the active system alerts; empty when there are none. */
function SystemAlertBanner({
  loadAlerts = loadActiveSystemAlerts,
  pollIntervalMs = SYSTEM_ALERT_POLL_INTERVAL_MS,
  onLoadError = logLoadError,
}: SystemAlertBannerProps) {
  const [alerts, setAlerts] = React.useState<ActiveSystemAlert[]>([]);

  // The latest callbacks are kept in refs so that a new function identity
  // from the parent does not restart the polling interval.
  const loadRef = React.useRef(loadAlerts);
  const errorRef = React.useRef(onLoadError);
  loadRef.current = loadAlerts;
  errorRef.current = onLoadError;

  React.useEffect(() => {
    let cancelled = false;

    async function refresh(): Promise<void> {
      try {
        const next = await loadRef.current();
        if (!cancelled) {
          setAlerts(next);
        }
      } catch (error) {
        if (!cancelled) {
          // A failed load hides the banner rather than showing stale or
          // technical information; the failure goes to the console only.
          setAlerts([]);
          errorRef.current(error);
        }
      }
    }

    void refresh();
    const timer = window.setInterval(() => {
      void refresh();
    }, pollIntervalMs);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pollIntervalMs]);

  if (alerts.length === 0) {
    return null;
  }

  return (
    // Page-level spacing matches the admin pages' own `p-4 md:p-6` padding.
    <div className="px-4 pt-4 md:px-6 md:pt-6">
      {alerts.map((alert) => (
        <div
          key={alert.id}
          role="alert"
          className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          {alert.kind === EMAIL_DELIVERY_ALERT_KIND
            ? `${alert.message} Last successful send: ${formatLastSuccessfulSend(alert.lastSuccessAt)}.`
            : alert.message}
        </div>
      ))}
    </div>
  );
}

export { SystemAlertBanner };
export type { SystemAlertBannerProps };
