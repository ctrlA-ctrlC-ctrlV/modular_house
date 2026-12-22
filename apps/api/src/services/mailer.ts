/**
 * Mailer Service
 * =============================================================================
 *
 * PURPOSE:
 * Single outbound-email gateway for the API. Sends quote notifications to the
 * team, customer confirmations and admin authentication emails through one
 * pooled SMTP transport.
 *
 * RESPONSIBILITIES:
 * - Build the transport (pooled Nodemailer SMTP by default). Readiness is
 *   owned by `MailTransportHealth`, which re-verifies after a failure instead
 *   of caching the boot result for the life of the process.
 * - Send a message, retrying transient failures (SMTP 4xx replies and
 *   network errors) with exponential back-off. Permanent SMTP rejections
 *   (5xx, for example 550 or 535) fail immediately.
 * - Report each outcome as an `EmailResult` without throwing (`sendEmail`),
 *   or throw `EmailDeliveryError` on failure (`sendEmailOrThrow`) for flows
 *   that must not continue without the email.
 * - Log each attempt without recipient addresses or subjects: only the
 *   recipient domains, attempt counts, durations, message ids and the
 *   transport error with any address redacted.
 *
 * COLLABORATORS:
 * - `config.mail` (`../config/env.ts`): host, port, credentials, sender and
 *   the verification TTL and interval.
 * - `MailTransportHealth` (`./mail-transport-health.ts`): readiness state,
 *   exposed as `health` for the periodic check and for alerting.
 * - `SubmissionsService` and the admin authentication flows, which use the
 *   exported `mailer` singleton.
 *
 * EXTENSION POINTS:
 * - `MailerDependencies` (constructor, optional): `transportFactory` replaces
 *   the SMTP transport, `clock` replaces wall-clock time and back-off sleeps,
 *   and `verifyTtlMs` sets how long a successful verification is trusted.
 *   Omitting it keeps the production behaviour, which lets tests run without
 *   an SMTP server or network access.
 *
 * =============================================================================
 */

import nodemailer from 'nodemailer';
import type { SendMailOptions } from 'nodemailer';
import { config } from '../config/env.js';
import { logger } from '../middleware/logger.js';
import { MailTransportHealth } from './mail-transport-health.js';
import { EmailDeliveryError } from './email-delivery-error.js';
import { redactEmailAddresses } from '../lib/redact-email-addresses.js';

/** Maximum retry attempts for transient email failures */
const MAX_RETRY_ATTEMPTS = 3;

/** Base delay for exponential backoff (milliseconds) */
const RETRY_BASE_DELAY_MS = 2000;

/** SMTP connection timeout (milliseconds) */
const CONNECTION_TIMEOUT_MS = 10000;

/** SMTP greeting timeout (milliseconds) */
const GREETING_TIMEOUT_MS = 10000;

/** Socket inactivity timeout (milliseconds) */
const SOCKET_TIMEOUT_MS = 30000;

/** Network-level error codes that indicate a transient failure. */
const RETRYABLE_ERROR_CODES: readonly string[] = ['ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET', 'ESOCKET'];

/**
 * Substrings of an SMTP response, without a reply code, that indicate a
 * transient failure.
 */
const RETRYABLE_RESPONSE_TERMS: readonly string[] = ['timeout', 'connection', 'network', 'temporarily'];

// ---------------------------------------------------------------------------
// Injectable dependencies
// ---------------------------------------------------------------------------

/** Delivery details returned by a transport for an accepted message. */
export interface MailTransportSendInfo {
  /** Message-ID assigned to the accepted message, when the transport reports one. */
  messageId?: string;
}

/**
 * Minimal transport contract used by `MailerService`. Nodemailer's
 * `Transporter` satisfies it, and tests supply a fake.
 */
export interface MailTransport {
  /** Submits one message; rejects with the transport error on failure. */
  sendMail(options: SendMailOptions): Promise<MailTransportSendInfo>;
  /** Checks connectivity and authentication; rejects on failure. */
  verify(): Promise<true>;
  /** Releases pooled connections. */
  close(): void;
}

/** Source of time and delays, injectable so tests need not wait. */
export interface MailClock {
  /** Current time in milliseconds since the Unix epoch. */
  now(): number;
  /** Resolves after the given number of milliseconds. */
  sleep(ms: number): Promise<void>;
}

/** Optional collaborators of `MailerService`. */
export interface MailerDependencies {
  /**
   * Creates the transport once, during construction.
   * @default createSmtpTransport (pooled Nodemailer SMTP from `config.mail`)
   */
  transportFactory?: () => MailTransport;
  /**
   * Time source for durations, result timestamps and retry back-off.
   * @default SYSTEM_MAIL_CLOCK
   */
  clock?: MailClock;
  /**
   * Time for which a successful verification is trusted, in milliseconds.
   * @default config.mail.verifyTtlMs (MAIL_VERIFY_TTL_MS, 60000)
   */
  verifyTtlMs?: number;
}

/** Wall-clock implementation of `MailClock`. */
export const SYSTEM_MAIL_CLOCK: MailClock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/**
 * Builds the production transport: a pooled Nodemailer SMTP connection
 * configured from `config.mail`.
 */
export function createSmtpTransport(): MailTransport {
  const hasAuth = !!(config.mail.user && config.mail.pass);

  return nodemailer.createTransport({
    host: config.mail.host,
    port: config.mail.port,
    secure: config.mail.secure,
    auth: hasAuth ? {
      user: config.mail.user,
      pass: config.mail.pass,
    } : undefined,
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
    connectionTimeout: CONNECTION_TIMEOUT_MS,
    greetingTimeout: GREETING_TIMEOUT_MS,
    socketTimeout: SOCKET_TIMEOUT_MS,
    tls: {
      rejectUnauthorized: config.mail.rejectUnauthorized,
    },
  });
}

/** Error fields that Nodemailer attaches to SMTP and socket failures. */
interface SmtpErrorFields {
  /** Numeric SMTP reply code, for example 451 or 550. */
  responseCode?: number;
  /** Full SMTP reply text. */
  response?: string;
  /** Nodemailer or Node.js error code, for example ECONNRESET or EAUTH. */
  code?: string;
  /** SMTP command that failed, for example `RCPT TO`. */
  command?: string;
}

/**
 * Internal outcome of a send: the public `EmailResult` plus the SMTP
 * details that the transport health needs. Only the `EmailResult` fields
 * are returned to callers, so the public contract is unchanged.
 */
interface SendAttemptOutcome {
  /** Result returned to the caller. */
  result: EmailResult;
  /** Nodemailer or Node.js error code of the final failure, when known. */
  code?: string;
  /** SMTP reply code of the final failure, when known. */
  responseCode?: number;
  /** True when the final failure was a recipient rejection (`RCPT TO`). */
  recipientRejected: boolean;
  /** Error raised by the transport on the final failed attempt. */
  error?: unknown;
}

/**
 * Recipient information that may be logged. Full addresses identify
 * customers and are never logged; the domain is enough to trace delivery
 * problems with one provider.
 */
interface SendLogContext {
  /** Distinct, lower-cased domains of the message recipients. */
  recipientDomains: string[];
}

/** SMTP reply codes that reject a recipient address when no enhanced status code says otherwise. */
const ADDRESS_REJECTION_REPLY_CODES: readonly number[] = [550, 551, 553];

/**
 * Matches the RFC 3463 enhanced status code (`class.subject.detail`) that
 * follows the reply code at the start of an SMTP reply, for example
 * `550 5.1.1`. Anchoring prevents a dotted number elsewhere in the text,
 * such as an IP address, from being read as a status code.
 */
const ENHANCED_STATUS_PATTERN = /^\d{3}[ -]([245])\.(\d{1,3})\.(\d{1,3})\b/;

/**
 * Mailbox-status codes (RFC 3463, subject 2) that concern one recipient's
 * mailbox rather than the server: `5.2.1` mailbox disabled, `5.2.2` mailbox
 * full.
 */
const RECIPIENT_MAILBOX_STATUS_DETAILS: readonly string[] = ['1', '2'];

/**
 * Decides whether a failure on the `RCPT TO` command rejects the recipient
 * address itself (for example a mistyped or unknown mailbox), as opposed to
 * a server-side fault on that command such as `554 5.7.1 Relay access
 * denied` or `530 5.7.0 Authentication required`.
 *
 * - With an enhanced status code: permanent address-status codes (`5.1.x`,
 *   RFC 3463 "Addressing Status") and the recipient mailbox codes `5.2.1`
 *   (disabled) and `5.2.2` (full) qualify.
 * - Without one: only the 5xx reply codes 550, 551 and 553 qualify.
 * Transient (4xx) failures never qualify; they concern the server.
 */
function isRecipientAddressRejection(fields: SmtpErrorFields): boolean {
  if (fields.command !== 'RCPT TO' || fields.responseCode === undefined) {
    return false;
  }
  if (fields.responseCode < 500 || fields.responseCode >= 600) {
    return false;
  }
  const enhanced = fields.response === undefined ? null : ENHANCED_STATUS_PATTERN.exec(fields.response);
  if (enhanced !== null) {
    const [, statusClass, subject, detail] = enhanced;
    return (
      statusClass === '5' &&
      (subject === '1' || (subject === '2' && RECIPIENT_MAILBOX_STATUS_DETAILS.includes(detail)))
    );
  }
  return ADDRESS_REJECTION_REPLY_CODES.includes(fields.responseCode);
}

/**
 * Extracts the distinct recipient domains from an address list such as
 * `a@x.ie, "B" <b@y.com>`. Entries without an `@` are skipped.
 */
function toRecipientDomains(to: string): string[] {
  const domains = new Set<string>();
  for (const entry of to.split(',')) {
    // The domain is the text after the last `@`, up to a closing bracket,
    // quote or whitespace.
    const match = /@([^\s<>"']+)/.exec(entry.slice(entry.lastIndexOf('@')));
    if (match) {
      domains.add(match[1].toLowerCase());
    }
  }
  return [...domains];
}

/**
 * Extracts the Nodemailer error fields from an unknown thrown value. Each
 * field is narrowed by type; anything else is ignored.
 */
function readSmtpErrorFields(error: unknown): SmtpErrorFields {
  const fields: SmtpErrorFields = {};
  if (typeof error !== 'object' || error === null) {
    return fields;
  }
  if ('responseCode' in error && typeof error.responseCode === 'number') {
    fields.responseCode = error.responseCode;
  }
  if ('response' in error && typeof error.response === 'string') {
    fields.response = error.response;
  }
  if ('code' in error && typeof error.code === 'string') {
    fields.code = error.code;
  }
  if ('command' in error && typeof error.command === 'string') {
    fields.command = error.command;
  }
  return fields;
}

/**
 * Describes a single email attachment. The structure intentionally mirrors
 * the subset of `nodemailer.Attachment` that the application uses, which
 * keeps the mailer interface decoupled from the underlying transport library
 * while remaining trivially convertible.
 */
export interface EmailAttachment {
  /** Display filename shown to the recipient (e.g. "floor-plan.svg"). */
  filename: string;
  /** Raw attachment content. Buffers are preferred for binary safety. */
  content: Buffer | string;
  /** Optional MIME content type (e.g. "image/svg+xml"). */
  contentType?: string;
}

export interface EmailOptions {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  from?: string;
  /**
   * Optional list of files to attach. Each entry is forwarded to the
   * underlying SMTP transport as a regular MIME attachment.
   */
  attachments?: EmailAttachment[];
}

export interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
  attempt: number;
  timestamp: Date;
}

export class MailerService {
  private transporter: MailTransport;
  private readonly clock: MailClock;

  /**
   * Readiness of the transport. `server.ts` starts and stops its periodic
   * check; alerting subscribes to its changes of state.
   */
  readonly health: MailTransportHealth;

  /**
   * @param dependencies - Optional collaborators; see `MailerDependencies`.
   *   Omitted members fall back to the production defaults.
   */
  constructor(dependencies: MailerDependencies = {}) {
    const hasAuth = !!(config.mail.user && config.mail.pass);
    
    if (!hasAuth) {
      logger.warn(
        'SMTP authentication not configured (MAIL_USER or MAIL_PASS missing). ' +
        'Email sending may fail if the SMTP server requires authentication.'
      );
    }

    if (!config.mail.rejectUnauthorized) {
      logger.warn(
        'MAIL_REJECT_UNAUTHORIZED is set to false. ' +
        'TLS certificate validation is disabled. This should only be used temporarily.'
      );
    }

    // Resolve each optional dependency to its production default.
    this.clock = dependencies.clock ?? SYSTEM_MAIL_CLOCK;
    this.transporter = (dependencies.transportFactory ?? createSmtpTransport)();

    // Readiness is delegated to the health tracker, which verifies through
    // `verifyConnection` (and therefore keeps its log entries).
    this.health = new MailTransportHealth({
      verify: () => this.verifyConnection(),
      clock: this.clock,
      ttlMs: dependencies.verifyTtlMs ?? config.mail.verifyTtlMs,
      intervalMs: config.mail.verifyIntervalMs,
    });

    // Boot verification, non-blocking so the server can start. `check()`
    // never rejects, and callers of `ensureReady()` join it while it runs.
    void this.health.check();
  }

  /**
   * Verify SMTP connection. Returns true if successful.
   */
  private async verifyConnection(): Promise<void> {
    try {
      await this.transporter.verify();
      logger.info({
        host: config.mail.host,
        port: config.mail.port,
        secure: config.mail.secure,
        hasAuth: !!(config.mail.user && config.mail.pass),
      }, 'SMTP connection verified successfully');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error({
        // Provider messages can quote the account name, so addresses are redacted.
        error: redactEmailAddresses(errorMessage),
        host: config.mail.host,
        port: config.mail.port,
      }, 'SMTP connection verification failed - email sending will not work until it succeeds');
      throw error;
    }
  }

  /**
   * Resolves true when the transport is usable. A `down` or `unknown` state
   * is verified again before resolving. An `up` state resolves true at once;
   * when its last verification is older than the TTL it is re-verified in
   * the background (see `MailTransportHealth.check`).
   */
  async ensureReady(): Promise<boolean> {
    return (await this.health.check()) === 'up';
  }

  /**
   * Whether the transport is currently known to work, without verifying.
   */
  get ready(): boolean {
    return this.health.snapshot().state === 'up';
  }

  /**
   * Decides whether a failed send is worth another attempt.
   *
   * SMTP reply classes (RFC 5321, section 4.2.1): 4xx is a transient
   * failure and is retried; 5xx is permanent (for example 550 mailbox
   * unavailable or 535 authentication failed) and repeating the same
   * request cannot succeed, so it is not retried. Errors without a reply
   * code are retried when their error code or response text indicates a
   * network or timeout problem.
   */
  private shouldRetry(error: unknown): boolean {
    const { responseCode, response, code } = readSmtpErrorFields(error);

    // A reply code is authoritative: permanent 5xx, transient 4xx.
    if (responseCode !== undefined) {
      if (responseCode >= 500 && responseCode < 600) {
        return false;
      }
      if (responseCode >= 400 && responseCode < 500) {
        return true;
      }
    }

    // Connection, timeout and socket errors raised below the SMTP layer.
    if (code !== undefined && RETRYABLE_ERROR_CODES.includes(code)) {
      return true;
    }

    // Response text that describes a transient condition.
    if (response !== undefined) {
      const normalised = response.toLowerCase();
      return RETRYABLE_RESPONSE_TERMS.some((term) => normalised.includes(term));
    }

    return false;
  }

  /**
   * Calculate exponential backoff delay
   */
  private getRetryDelay(attempt: number): number {
    // Exponential backoff: 2s, 4s, 8s, etc.
    return RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1);
  }

  /**
   * Sends one message, retrying transient failures, and returns the final
   * outcome. Log entries carry `logContext` in place of the recipient and
   * subject.
   */
  private async sendWithRetry(
    mailOptions: SendMailOptions,
    logContext: SendLogContext,
    attempt: number = 1
  ): Promise<SendAttemptOutcome> {
    const startTime = this.clock.now();

    try {
      logger.info({
        ...logContext,
        attempt,
        maxAttempts: MAX_RETRY_ATTEMPTS,
      }, 'Attempting to send email');

      const info = await this.transporter.sendMail(mailOptions);
      const duration = this.clock.now() - startTime;

      logger.info({
        messageId: info.messageId,
        ...logContext,
        attempt,
        duration_ms: duration,
      }, 'Email sent successfully');

      return {
        result: {
          success: true,
          messageId: info.messageId,
          attempt,
          timestamp: new Date(this.clock.now()),
        },
        recipientRejected: false,
      };

    } catch (error) {
      const duration = this.clock.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      // SMTP errors often quote the recipient, so the logged copy is redacted.
      const loggedError = redactEmailAddresses(errorMessage);
      const smtpFields = readSmtpErrorFields(error);
      const { code, responseCode } = smtpFields;

      logger.error({
        error: loggedError,
        // `errorCode`, not `code`: the logger redacts any `code` field
        // because it is used for one-time login codes.
        errorCode: code,
        responseCode,
        ...logContext,
        attempt,
        maxAttempts: MAX_RETRY_ATTEMPTS,
        duration_ms: duration,
      }, 'Email send failed');

      // Retry logic: retry up to MAX_RETRY_ATTEMPTS on transient errors
      if (attempt < MAX_RETRY_ATTEMPTS && this.shouldRetry(error)) {
        const delay = this.getRetryDelay(attempt);
        logger.warn({
          ...logContext,
          error: loggedError,
          nextAttempt: attempt + 1,
          delayMs: delay,
        }, 'Retrying email send due to transient error');

        await this.clock.sleep(delay);
        return this.sendWithRetry(mailOptions, logContext, attempt + 1);
      }

      return {
        result: {
          success: false,
          error: errorMessage,
          attempt,
          timestamp: new Date(this.clock.now()),
        },
        code,
        responseCode,
        recipientRejected: isRecipientAddressRejection(smtpFields),
        error,
      };
    }
  }

  /**
   * Send an email, retrying transient failures (SMTP 4xx and network
   * errors). Never throws; the outcome is reported in the `EmailResult`.
   */
  async sendEmail(options: EmailOptions): Promise<EmailResult> {
    return (await this.deliver(options)).result;
  }

  /**
   * Send an email like `sendEmail`, but throw when it cannot be delivered.
   * Intended for flows that must not continue without the email, such as
   * one-time codes and password resets (E-MAILFAIL).
   *
   * @returns The `EmailResult` of a successful send.
   * @throws EmailDeliveryError carrying the attempt count, the SMTP reply
   *   code when known, and the transport error as `cause`.
   */
  async sendEmailOrThrow(options: EmailOptions): Promise<EmailResult> {
    const outcome = await this.deliver(options);
    if (outcome.result.success) {
      return outcome.result;
    }
    throw new EmailDeliveryError({
      attempts: outcome.result.attempt,
      smtpCode: outcome.responseCode,
      cause: outcome.error,
    });
  }

  /**
   * Shared send path of `sendEmail` and `sendEmailOrThrow`: builds the
   * message, sends it with retries and reports the outcome to the
   * transport health.
   */
  private async deliver(options: EmailOptions): Promise<SendAttemptOutcome> {
    const mailOptions: SendMailOptions = {
      from: options.from || `"${config.mail.fromName}" <${config.mail.fromEmail}>`,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
      // Attachments are passed through verbatim. Nodemailer accepts any
      // shape compatible with its `Attachment` type, of which our
      // `EmailAttachment` is a strict subset.
      attachments: options.attachments,
    };

    // The final outcome, after any retries, updates the transport health:
    // a failure marks it down so that the next readiness check re-verifies.
    // The SMTP codes are passed on, and a recipient rejection is flagged so
    // that it does not mark the transport down.
    const outcome = await this.sendWithRetry(mailOptions, {
      recipientDomains: toRecipientDomains(options.to),
    });
    this.health.recordSendResult({
      success: outcome.result.success,
      error: outcome.result.error,
      code: outcome.code,
      responseCode: outcome.responseCode,
      recipientRejected: outcome.recipientRejected,
    });
    return outcome;
  }

  /**
   * Send internal notification email (e.g., for form submissions).
   *
   * Accepts an optional `attachments` array so callers (such as the
   * configurator submission pipeline) can ship supplementary files like
   * the customer's selected floor plan alongside the notification.
   */
  async sendInternalNotification(
    subject: string,
    content: string,
    htmlContent?: string,
    attachments?: EmailAttachment[],
  ): Promise<EmailResult> {
    return this.sendEmail({
      to: config.mail.internalTo,
      subject: `[Modular House] ${subject}`,
      text: content,
      html: htmlContent,
      attachments,
    });
  }

  /**
   * Send customer confirmation email
   */
  async sendCustomerConfirmation(customerEmail: string, subject: string, content: string, htmlContent?: string): Promise<EmailResult> {
    return this.sendEmail({
      to: customerEmail,
      subject,
      text: content,
      html: htmlContent,
    });
  }

  /**
   * Close the mail transporter connection pool
   */
  async close(): Promise<void> {
    this.transporter.close();
    logger.info('Mail transporter connection pool closed');
  }
}

// Export singleton instance
export const mailer = new MailerService();