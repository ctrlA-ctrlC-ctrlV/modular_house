/**
 * Email Health Alert Message
 * =============================================================================
 *
 * PURPOSE:
 * Renders an `EmailHealthEvent` as one plain-text sentence, shared by every
 * alert channel so that the log entry and the external notifications read
 * the same.
 *
 * RESPONSIBILITIES:
 * - Produce a short, operator-facing summary of the event: its kind, the
 *   number of consecutive failures and the failure codes when known.
 * - Use only the fields of the event, which hold no secret, host, recipient
 *   address or message body.
 *
 * COLLABORATORS:
 * - `LogAlertChannel` and the other alert channels, which use the sentence as
 *   their human-readable text.
 *
 * EXTENSION POINTS:
 * - A channel that needs a different wording supplies its own formatter
 *   instead of changing this one.
 *
 * =============================================================================
 */

import type { EmailHealthErrorSummary, EmailHealthEvent } from './email-health.types.js';

/**
 * Describes the failure codes in parentheses, for example
 * ` (last error EAUTH, SMTP 535)`, or returns an empty string when no code
 * is known.
 */
function describeErrorCodes(error: EmailHealthErrorSummary | null): string {
  if (error === null) {
    return '';
  }
  const parts: string[] = [];
  if (error.code !== undefined) {
    parts.push(`last error ${error.code}`);
  }
  if (error.responseCode !== undefined) {
    parts.push(`SMTP ${error.responseCode}`);
  }
  return parts.length === 0 ? '' : ` (${parts.join(', ')})`;
}

/** Pluralises the word "failure" for the given count. */
function describeFailureCount(count: number): string {
  return `${count} consecutive ${count === 1 ? 'failure' : 'failures'}`;
}

/**
 * Formats an event as one sentence.
 *
 * @example
 * formatEmailHealthMessage(downEvent)
 * // 'Email delivery is down: 3 consecutive failures (last error EAUTH, SMTP 535).'
 */
export function formatEmailHealthMessage(event: EmailHealthEvent): string {
  switch (event.type) {
    case 'degraded':
      return (
        `Email delivery is degraded: ${describeFailureCount(event.consecutiveFailures)}` +
        `${describeErrorCodes(event.lastError)}.`
      );
    case 'down':
      return (
        `Email delivery is down: ${describeFailureCount(event.consecutiveFailures)}` +
        `${describeErrorCodes(event.lastError)}.`
      );
    case 'recovered':
      return 'Email delivery has recovered.';
  }
}
