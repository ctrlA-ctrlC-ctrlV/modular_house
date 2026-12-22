/**
 * Log Alert Channel
 * =============================================================================
 *
 * PURPOSE:
 * The always-on email health alert destination: writes each event as one
 * structured log entry, so an outage is visible in the API logs even when no
 * external channel is configured (plan.md, section 4, "Channels").
 *
 * RESPONSIBILITIES:
 * - Write exactly one entry per event: `error` for `degraded` and `down`,
 *   `info` for `recovered`.
 * - Tag every entry with `alert: 'email-health'` so log search can find the
 *   whole alert history with a single filter.
 * - Serialise timestamps as ISO 8601 strings and log the error codes only.
 *   Codes are nested under `lastError` because the logger redacts a
 *   top-level `code` field (it is reserved for one-time passcodes).
 *
 * COLLABORATORS:
 * - `logger` (`../../middleware/logger.ts`): the default sink.
 * - `formatEmailHealthMessage` (`./email-health-message.ts`): the entry text.
 * - `EmailHealthMonitor`: calls `notify()` for each event.
 *
 * EXTENSION POINTS:
 * - The sink is injected through the constructor (`EmailHealthLogger`), so
 *   tests and other runtimes can supply their own.
 *
 * =============================================================================
 */

import { logger } from '../../middleware/logger.js';
import { formatEmailHealthMessage } from './email-health-message.js';
import type {
  EmailHealthAlertChannel,
  EmailHealthEvent,
  EmailHealthEventType,
} from './email-health.types.js';

/** Value of the `alert` field on every email health log entry. */
export const EMAIL_HEALTH_ALERT_TAG = 'email-health';

/**
 * Minimal structured logger used by the alert code. The application's Pino
 * logger satisfies it.
 */
export interface EmailHealthLogger {
  /** Writes an informational entry with structured fields. */
  info(fields: Record<string, unknown>, message: string): void;
  /** Writes an error entry with structured fields. */
  error(fields: Record<string, unknown>, message: string): void;
}

/** Log level used for each event kind. */
const LOG_LEVEL_BY_EVENT_TYPE: Readonly<Record<EmailHealthEventType, keyof EmailHealthLogger>> = {
  degraded: 'error',
  down: 'error',
  recovered: 'info',
};

export class LogAlertChannel implements EmailHealthAlertChannel {
  readonly name = 'log';

  /**
   * @param log - Destination of the entries.
   *   Defaults to the application logger.
   */
  constructor(private readonly log: EmailHealthLogger = logger) {}

  /** Writes one structured entry describing the event. Never rejects. */
  async notify(event: EmailHealthEvent): Promise<void> {
    const fields: Record<string, unknown> = {
      alert: EMAIL_HEALTH_ALERT_TAG,
      event: event.type,
      occurredAt: event.occurredAt.toISOString(),
      consecutiveFailures: event.consecutiveFailures,
      lastSuccessAt: event.lastSuccessAt === null ? null : event.lastSuccessAt.toISOString(),
      // Copied field by field so that only the codes leave the event.
      lastError:
        event.lastError === null
          ? null
          : { code: event.lastError.code, responseCode: event.lastError.responseCode },
    };
    this.log[LOG_LEVEL_BY_EVENT_TYPE[event.type]](fields, formatEmailHealthMessage(event));
  }
}
