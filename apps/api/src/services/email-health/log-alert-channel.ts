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
  EmailHealthErrorSummary,
  EmailHealthEvent,
  EmailHealthEventType,
} from './email-health.types.js';

/** Value of the `alert` field on every email health log entry. */
export const EMAIL_HEALTH_ALERT_TAG = 'email-health';

/**
 * Minimal structured logger used by the alert code. The application's Pino
 * logger satisfies it. The field parameter mirrors Pino's loose object
 * signature, so that every alert module (the channel, the monitor) can log
 * its own named field shape through the same sink.
 */
export interface EmailHealthLogger {
  /** Writes an informational entry with structured fields. */
  info(fields: object, message: string): void;
  /** Writes an error entry with structured fields. */
  error(fields: object, message: string): void;
}

/** Structured fields of the entry written for one email health event. */
export interface EmailHealthLogFields {
  /** Constant tag that groups every email health alert in log search. */
  alert: typeof EMAIL_HEALTH_ALERT_TAG;
  /** Kind of event. */
  event: EmailHealthEventType;
  /** Time at which the event was raised, as an ISO 8601 string. */
  occurredAt: string;
  /** Failed verifications and sends since the last success. */
  consecutiveFailures: number;
  /** Time of the last successful send, as an ISO 8601 string, or null. */
  lastSuccessAt: string | null;
  /** Codes of the most recent failure, or null after a success. */
  lastError: EmailHealthErrorSummary | null;
}

/** Log level used for each event kind. */
const LOG_LEVEL_BY_EVENT_TYPE: Readonly<Record<EmailHealthEventType, keyof EmailHealthLogger>> = {
  degraded: 'error',
  down: 'error',
  recovered: 'info',
};

/**
 * Alert channel that writes each email health event as one structured log
 * entry. Always registered, because it needs no configuration and cannot be
 * affected by the mail outage it reports.
 */
export class LogAlertChannel implements EmailHealthAlertChannel {
  /** Identifier used when the monitor reports a failure of this channel. */
  readonly name = 'log';

  /**
   * @param log - Destination of the entries.
   *   @default logger (the application Pino logger)
   */
  constructor(private readonly log: EmailHealthLogger = logger) {}

  /**
   * Writes one structured entry describing the event. Rejects only if the
   * injected logger throws; the monitor isolates such a rejection (see
   * `EmailHealthAlertChannel.notify`).
   */
  async notify(event: EmailHealthEvent): Promise<void> {
    const fields: EmailHealthLogFields = {
      alert: EMAIL_HEALTH_ALERT_TAG,
      event: event.type,
      // Timestamps are serialised as ISO 8601 strings, which are stable
      // across log processors and can be compared and searched as text.
      occurredAt: event.occurredAt.toISOString(),
      consecutiveFailures: event.consecutiveFailures,
      lastSuccessAt: event.lastSuccessAt === null ? null : event.lastSuccessAt.toISOString(),
      // Copied field by field so that only the codes leave the event, even
      // if a runtime object carries extra properties.
      lastError:
        event.lastError === null
          ? null
          : { code: event.lastError.code, responseCode: event.lastError.responseCode },
    };

    // The level follows from the event kind. `LOG_LEVEL_BY_EVENT_TYPE` is
    // keyed by `EmailHealthEventType`, so a new kind fails to compile until
    // it is given a level.
    const level = LOG_LEVEL_BY_EVENT_TYPE[event.type];
    this.log[level](fields, formatEmailHealthMessage(event));
  }
}
