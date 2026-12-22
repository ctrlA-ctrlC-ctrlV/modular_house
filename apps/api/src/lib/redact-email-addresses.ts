/**
 * Email Address Redaction
 * =============================================================================
 *
 * PURPOSE:
 * Removes email addresses from free text before it is stored, logged or
 * reported. SMTP replies and Nodemailer error messages frequently quote the
 * sender or recipient (for example `550 5.1.1 <user@example.com>`), and
 * recipient addresses must not reach logs, health output or alert payloads
 * (email-delivery implementation script, "Decisions already made", item 6).
 *
 * COLLABORATORS:
 * - `services/email-outage-report.ts`: failure reasons in the outage report.
 * - `services/mail-transport-health.ts`: the recorded last error.
 *
 * =============================================================================
 */

/** Replacement text for each email address found. */
export const REDACTED_EMAIL_ADDRESS = '[redacted]';

/**
 * Matches an email-address-like token. Angle brackets, quotes and whitespace
 * are excluded from both parts so that surrounding SMTP punctuation such as
 * `<user@example.com>` is preserved around the redaction marker.
 */
const EMAIL_ADDRESS_PATTERN = /[^\s<>"'@]+@[^\s<>"'@]+\.[^\s<>"'@]+/g;

/**
 * Replaces every email address in the text with `[redacted]`.
 *
 * @param text - Free text that may contain addresses.
 * @returns The text with each address replaced.
 */
export function redactEmailAddresses(text: string): string {
  return text.replace(EMAIL_ADDRESS_PATTERN, REDACTED_EMAIL_ADDRESS);
}
