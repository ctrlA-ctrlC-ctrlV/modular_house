/**
 * Submission Email Resend Service
 * =============================================================================
 *
 * PURPOSE:
 * Re-sends the internal quote notification of a stored submission, so that
 * the team can recover enquiries whose email failed during an outage
 * (plan.md, section 5; email-delivery task E12). Owner input "Resend scope":
 * the internal notification only; the customer is never emailed again.
 *
 * RESPONSIBILITIES:
 * - Load the submission and the quote number of the customer record created
 *   with it, so the notification uses the same template as the original.
 * - Send through `SubmissionsService.sendInternalNotification`, the path
 *   used at submission time.
 * - Rewrite `email_log` with the new internal result and `resentAt`,
 *   keeping the original customer result and processing time.
 * - Record a `SUBMISSION_EMAIL_RESENT` audit row for the acting admin.
 * - Run resends one at a time (`SerialTaskQueue`), so a burst of clicks
 *   cannot overload the SMTP provider.
 *
 * COLLABORATORS:
 * - `SubmissionsService` (`./submissions.ts`): template selection and send.
 * - `AuditLogService` (`./auditLog.ts`): the audit row.
 * - `routes/admin/submission-email-resend.ts`: the HTTP endpoint.
 *
 * EXTENSION POINTS:
 * - `SubmissionEmailResendDependencies`: the database, the notifier, the
 *   audit log, the clock and the queue are injectable; a later scope (for
 *   example customer confirmations) is a new notifier, not a change here.
 *
 * =============================================================================
 */

import { Prisma, type PrismaClient, type Submission } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { SerialTaskQueue } from '../lib/serial-task-queue.js';
import { logger } from '../middleware/logger.js';
import { emailLogSchema, type EmailLog, type EmailResultLog } from '../types/submission.js';
import { AUDIT_ACTIONS, AuditLogService, type AuditLogInput } from './auditLog.js';
import { SubmissionsService } from './submissions.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * Largest gap between a submission and the customer record created in the
 * same transaction. The two rows share no foreign key, so the customer is
 * matched by email address and creation time.
 */
export const CUSTOMER_MATCH_WINDOW_MS = 60_000;

/** The admin who asked for the resend, for the audit row. */
export interface ResendActor {
  /** Acting admin's user id. */
  userId: string;
  /** Request IP address. */
  ipAddress: string;
  /** Request User-Agent header, or null. */
  userAgent: string | null;
}

/** Outcome of a resend. */
export interface SubmissionEmailResendResult {
  /** Submission whose notification was re-sent. */
  submissionId: string;
  /** Result of the new internal notification, as stored in `email_log`. */
  internal: EmailResultLog;
  /** Time of the resend, as stored in `email_log.resentAt`. */
  resentAt: string;
}

/** Sends the internal notification of a submission. */
export type InternalNotifier = (submission: Submission, quoteNumber?: string) => Promise<EmailResultLog>;

/** The part of the Prisma client the service uses. */
export type SubmissionEmailResendDatabase = Pick<PrismaClient, 'submission' | 'customer'>;

/** The part of `AuditLogService` the service uses. */
export interface ResendAuditLog {
  /** Writes one audit row. */
  log(input: AuditLogInput): Promise<void>;
}

/** Optional collaborators of `SubmissionEmailResendService`. */
export interface SubmissionEmailResendDependencies {
  /**
   * Database client.
   * @default prisma (the application client)
   */
  database?: SubmissionEmailResendDatabase;
  /**
   * Sends the internal notification.
   * @default SubmissionsService.sendInternalNotification
   */
  notify?: InternalNotifier;
  /**
   * Audit log writer.
   * @default new AuditLogService()
   */
  auditLog?: ResendAuditLog;
  /**
   * Current time.
   * @default () => new Date()
   */
  now?: () => Date;
  /**
   * Queue that serialises resends.
   * @default a queue owned by this instance
   */
  queue?: SerialTaskQueue;
}

/** Raised when no submission has the requested id. */
export class SubmissionNotFoundError extends Error {
  constructor(readonly submissionId: string) {
    super('Submission not found');
    this.name = 'SubmissionNotFoundError';
  }
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

export class SubmissionEmailResendService {
  private readonly database: SubmissionEmailResendDatabase;
  private readonly notify: InternalNotifier;
  private readonly auditLog: ResendAuditLog;
  private readonly now: () => Date;
  private readonly queue: SerialTaskQueue;

  /**
   * @param dependencies - Optional collaborators; see
   *   `SubmissionEmailResendDependencies`.
   */
  constructor(dependencies: SubmissionEmailResendDependencies = {}) {
    this.database = dependencies.database ?? prisma;
    this.notify =
      dependencies.notify ??
      ((submission, quoteNumber) => SubmissionsService.sendInternalNotification(submission, quoteNumber));
    this.auditLog = dependencies.auditLog ?? new AuditLogService();
    this.now = dependencies.now ?? (() => new Date());
    this.queue = dependencies.queue ?? new SerialTaskQueue();
  }

  /**
   * Re-sends the internal notification of a submission and records it.
   * Waits for any resend already in progress.
   *
   * @throws SubmissionNotFoundError when the id is unknown.
   */
  resend(submissionId: string, actor: ResendActor): Promise<SubmissionEmailResendResult> {
    return this.queue.run(() => this.resendNow(submissionId, actor));
  }

  // -------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------

  /** One resend; runs inside the queue. */
  private async resendNow(submissionId: string, actor: ResendActor): Promise<SubmissionEmailResendResult> {
    const submission = await this.database.submission.findUnique({ where: { id: submissionId } });
    if (submission === null) {
      throw new SubmissionNotFoundError(submissionId);
    }

    const quoteNumber = await this.findQuoteNumber(submission);
    const internal = await this.notify(submission, quoteNumber);
    const resentAt = this.now().toISOString();

    // The previous log is external data (JSON column); it is parsed, and a
    // missing or malformed one is replaced rather than merged.
    const previous = emailLogSchema.safeParse(submission.emailLog);
    const emailLog: EmailLog = {
      internal,
      processedAt: previous.success ? previous.data.processedAt : resentAt,
      resentAt,
    };
    if (previous.success && previous.data.customer !== undefined) {
      emailLog.customer = previous.data.customer;
    }
    if (previous.success && previous.data.totalDurationMs !== undefined) {
      emailLog.totalDurationMs = previous.data.totalDurationMs;
    }

    // The email has been sent (or refused) at this point, so the record
    // keeping below must not turn the outcome into a 500: a caller seeing an
    // error would retry and email the team twice. Each write failure is
    // logged with ids and the error name only, as `processSubmission` does
    // for its own email log update.
    try {
      await this.database.submission.update({
        where: { id: submission.id },
        data: { emailLog: toEmailLogJson(emailLog) },
      });
    } catch (error) {
      logRecordFailure('email log update', submission.id, actor.userId, error);
    }

    try {
      await this.auditLog.log({
        userId: actor.userId,
        action: AUDIT_ACTIONS.SUBMISSION_EMAIL_RESENT,
        entity: 'submission',
        entityId: submission.id,
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
      });
    } catch (error) {
      logRecordFailure('audit log write', submission.id, actor.userId, error);
    }

    // Structured entry without customer data: ids, status and attempts only.
    logger.info(
      {
        submissionId: submission.id,
        userId: actor.userId,
        internalStatus: internal.status,
        internalAttempts: internal.attempts,
      },
      'Submission internal notification re-sent'
    );

    return { submissionId: submission.id, internal, resentAt };
  }

  /**
   * Finds the quote number of the customer record created with the
   * submission: same email address, created within
   * `CUSTOMER_MATCH_WINDOW_MS`, closest in time. Returns undefined when none
   * matches, in which case the generic notification template is used.
   */
  private async findQuoteNumber(submission: Submission): Promise<string | undefined> {
    const email = readPayloadEmail(submission.payload);
    if (email === undefined) {
      return undefined;
    }
    const createdMs = submission.createdAt.getTime();
    const candidates = await this.database.customer.findMany({
      where: {
        email,
        createdAt: {
          gte: new Date(createdMs - CUSTOMER_MATCH_WINDOW_MS),
          lte: new Date(createdMs + CUSTOMER_MATCH_WINDOW_MS),
        },
      },
      select: { quoteNumber: true, createdAt: true },
    });
    const closest = candidates.reduce<(typeof candidates)[number] | undefined>(
      (best, candidate) =>
        best === undefined ||
        Math.abs(candidate.createdAt.getTime() - createdMs) < Math.abs(best.createdAt.getTime() - createdMs)
          ? candidate
          : best,
      undefined
    );
    return closest?.quoteNumber;
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Reads the customer email from a stored payload (JSON column, external data). */
function readPayloadEmail(payload: Prisma.JsonValue): string | undefined {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return undefined;
  }
  const email = payload.email;
  return typeof email === 'string' ? email : undefined;
}

/** Converts one email result into a Prisma JSON object, omitting absent members. */
function toEmailResultJson(result: EmailResultLog): Prisma.InputJsonObject {
  return {
    status: result.status,
    attempts: result.attempts,
    ...(result.reason !== undefined ? { reason: result.reason } : {}),
    ...(result.sentAt !== undefined ? { sentAt: result.sentAt } : {}),
    ...(result.messageId !== undefined ? { messageId: result.messageId } : {}),
  };
}

/** Converts the email log into a Prisma JSON object, omitting absent members. */
function toEmailLogJson(emailLog: EmailLog): Prisma.InputJsonObject {
  return {
    internal: toEmailResultJson(emailLog.internal),
    processedAt: emailLog.processedAt,
    ...(emailLog.customer !== undefined ? { customer: toEmailResultJson(emailLog.customer) } : {}),
    ...(emailLog.totalDurationMs !== undefined ? { totalDurationMs: emailLog.totalDurationMs } : {}),
    ...(emailLog.resentAt !== undefined ? { resentAt: emailLog.resentAt } : {}),
  };
}

/** Logs a failed write after the send, with ids and the error name only. */
function logRecordFailure(write: string, submissionId: string, userId: string, error: unknown): void {
  logger.error(
    { submissionId, userId, errorName: error instanceof Error ? error.name : 'unknown' },
    `Submission resend: ${write} failed after the send`
  );
}

/** Shared instance used by the admin route, so all resends share one queue. */
export const submissionEmailResendService = new SubmissionEmailResendService();
