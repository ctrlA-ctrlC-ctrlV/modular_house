/**
 * Email Delivery Error
 * =============================================================================
 *
 * PURPOSE:
 * Error thrown by `MailerService.sendEmailOrThrow()` when a message cannot be
 * delivered after the mailer's retries. It lets flows that must not continue
 * without the email, such as admin one-time codes and password resets,
 * detect the failure with an ordinary `try/catch` (E-MAILFAIL in
 * `specs/012-panel-phase-1/plan.md`, section 4.2). `sendEmail()` keeps
 * reporting failures as an `EmailResult` and never throws.
 *
 * RESPONSIBILITIES:
 * - Carry the number of attempts made and, when the server answered, the
 *   SMTP reply code.
 * - Keep the original transport error as the standard `cause`.
 * - Keep recipient addresses and message content out of its own message, so
 *   the error can be logged safely.
 *
 * COLLABORATORS:
 * - `MailerService` (`./mailer.ts`) constructs it.
 * - The admin authentication route and service catch it (task E06).
 *
 * =============================================================================
 */

/** Details attached to an `EmailDeliveryError`. */
export interface EmailDeliveryErrorDetails {
  /** Number of send attempts made, including retries. */
  attempts: number;
  /** SMTP reply code of the final failure, when the server answered. */
  smtpCode?: number;
  /** Original error raised by the transport. */
  cause: unknown;
}

export class EmailDeliveryError extends Error {
  /** Number of send attempts made, including retries. */
  readonly attempts: number;
  /** SMTP reply code of the final failure, when the server answered. */
  readonly smtpCode?: number;

  /**
   * @param details - Attempt count, SMTP code and original error.
   */
  constructor(details: EmailDeliveryErrorDetails) {
    // The message is generic on purpose: the transport error, which may
    // quote the recipient, is available only through `cause`.
    const codeSuffix = details.smtpCode === undefined ? '' : ` (SMTP ${details.smtpCode})`;
    super(
      `Email delivery failed after ${details.attempts} attempt${details.attempts === 1 ? '' : 's'}${codeSuffix}`,
      { cause: details.cause }
    );
    this.name = 'EmailDeliveryError';
    this.attempts = details.attempts;
    if (details.smtpCode !== undefined) {
      this.smtpCode = details.smtpCode;
    }
  }
}
