/**
 * Email Health Alert Types
 * =============================================================================
 *
 * PURPOSE:
 * Defines the event model and the channel contract of email health alerting
 * (plan.md, section 4). The monitor raises an `EmailHealthEvent` when mail
 * delivery degrades, goes down or recovers, and hands it to every configured
 * `EmailHealthAlertChannel`.
 *
 * RESPONSIBILITIES:
 * - Name the event kinds as a string literal union.
 * - Fix the event payload, which carries timestamps, a failure count and
 *   error codes only. It has no field for an error message, a host, a
 *   credential, a recipient address or a message body, so no channel can
 *   publish one (implementation-script.md, "Decisions already made", item 6).
 * - Define the channel interface that every alert destination implements.
 *
 * COLLABORATORS:
 * - `EmailHealthMonitor`: produces events and dispatches them to channels.
 * - Channel implementations (`LogAlertChannel` and later destinations):
 *   consume events.
 *
 * EXTENSION POINTS:
 * - A new alert destination is a new class implementing
 *   `EmailHealthAlertChannel`; the monitor does not change. Email is never
 *   an alert destination, because an email outage cannot be reported by
 *   email (implementation-script.md, "Decisions already made", item 1).
 *
 * =============================================================================
 */

/**
 * Kind of email health event.
 * - `degraded`: the first failure after a period of health.
 * - `down`: failures have reached the alert threshold, or a periodic check
 *   failed; repeated no more often than once per cooldown.
 * - `recovered`: the first success after `down`.
 */
export type EmailHealthEventType = 'degraded' | 'down' | 'recovered';

/**
 * Codes of the most recent failure. The error message is deliberately
 * absent: provider messages can quote hosts and account names.
 */
export interface EmailHealthErrorSummary {
  /** Nodemailer or Node.js error code, for example `EAUTH` or `ECONNREFUSED`. */
  code?: string;
  /** SMTP reply code, for example 535 or 421. */
  responseCode?: number;
}

/** Payload delivered to every alert channel. */
export interface EmailHealthEvent {
  /** Kind of event. */
  type: EmailHealthEventType;
  /** Time at which the monitor raised the event. */
  occurredAt: Date;
  /** Failed verifications and sends since the last success. */
  consecutiveFailures: number;
  /** Codes of the most recent failure, or null after a success. */
  lastError: EmailHealthErrorSummary | null;
  /** Time of the last successful send, or null when none is known. */
  lastSuccessAt: Date | null;
}

/** Destination that receives email health events. */
export interface EmailHealthAlertChannel {
  /** Short identifier used in log entries, for example `log` or `webhook`. */
  readonly name: string;
  /**
   * Delivers one event. A rejection is logged by the monitor and never
   * prevents delivery to the other channels.
   */
  notify(event: EmailHealthEvent): Promise<void>;
}
