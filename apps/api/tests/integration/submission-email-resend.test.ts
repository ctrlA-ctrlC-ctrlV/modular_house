/**
 * Email delivery task E12: resend the internal notification for a submission.
 * =============================================================================
 *
 * PURPOSE:
 * Verifies `POST /admin/submissions/:id/resend-email`, which lets the team
 * re-send the internal quote notification of a submission whose email failed
 * during an outage (plan.md, section 5). Owner input "Resend scope": internal
 * notification only; the customer is never emailed again.
 *
 * COVERAGE:
 * - Success: 200 with the new internal `EmailResultLog`; `email_log` is
 *   rewritten with `resentAt`, the previous customer result is kept; one
 *   `SUBMISSION_EMAIL_RESENT` audit row; only the team address is emailed.
 * - Failure: 502 with the failed result, recorded in `email_log`.
 * - Unknown id: 404. A malformed id: 400.
 * - No permission: 403 for a role without `submissions:export`; 401 without
 *   a token.
 * - Serialisation: concurrent resends run one at a time.
 *
 * APPROACH:
 * The mailer module is replaced by the real `MailerService` on a fake
 * transport whose outcome each test sets, so the real send path (retries,
 * health, `EmailResult`) runs without SMTP. Runs against the local test
 * database on port 5434; rows created here are removed afterwards.
 *
 * =============================================================================
 */

import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import type { SendMailOptions } from 'nodemailer';
import type { MailerDependencies, MailTransport, MailTransportSendInfo } from '../../src/services/mailer.js';

/** Shared state of the fake transport, set per test. */
interface TransportState {
  /** `ok` accepts every message; `fail` rejects with SMTP 550 (not retried). */
  mode: 'ok' | 'fail';
  /** Delay before each send settles, in milliseconds. */
  delayMs: number;
  /** Messages accepted or attempted, in order. */
  sent: { to: string; subject: string }[];
  /** Highest number of sends in progress at the same time. */
  maxConcurrent: number;
  /** Sends in progress. */
  active: number;
}

const transportState = vi.hoisted(
  (): TransportState => ({ mode: 'ok', delayMs: 0, sent: [], maxConcurrent: 0, active: 0 })
);

vi.mock('../../src/services/mailer.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/services/mailer.js')>();

  /** Transport driven by `transportState`. */
  const scriptedTransport = (): MailTransport => ({
    verify: async () => true,
    sendMail: async (options: SendMailOptions): Promise<MailTransportSendInfo> => {
      transportState.active += 1;
      transportState.maxConcurrent = Math.max(transportState.maxConcurrent, transportState.active);
      try {
        transportState.sent.push({ to: String(options.to), subject: String(options.subject) });
        if (transportState.delayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, transportState.delayMs));
        }
        if (transportState.mode === 'fail') {
          throw Object.assign(new Error('550 5.1.1 mailbox unavailable'), { code: 'EENVELOPE', responseCode: 550 });
        }
        return { messageId: `<resend-${transportState.sent.length}@test>` };
      } finally {
        transportState.active -= 1;
      }
    },
    close: () => undefined,
  });

  /** Real MailerService whose default transport is the scripted one. */
  class ScriptedMailerService extends actual.MailerService {
    constructor(dependencies: MailerDependencies = {}) {
      super({ transportFactory: scriptedTransport, ...dependencies });
    }
  }

  return { ...actual, MailerService: ScriptedMailerService, mailer: new ScriptedMailerService() };
});

import app from '../../src/app.js';
import { config } from '../../src/config/env.js';
import { prisma, disconnectDb } from '../helpers/db.js';
import { createClock } from '../helpers/clock.js';
import { LoginCodeService } from '../../src/services/loginCode.js';
import { AUDIT_ACTIONS } from '../../src/services/auditLog.js';
import { emailLogSchema } from '../../src/types/submission.js';
import { SubmissionEmailResendService } from '../../src/services/submission-email-resend.js';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const RUN_ID = Date.now();
const CUSTOMER_EMAIL = `resend-customer-${RUN_ID}@example.com`;

/** Users created by this file, removed afterwards. */
const createdUserIds: string[] = [];
/** Submissions and customers created by this file, removed afterwards. */
const createdSubmissionIds: string[] = [];
const createdCustomerIds: string[] = [];

/**
 * Completes login and two-factor verification for a fresh user of the given
 * role and returns the bearer access token and the user id.
 */
async function createSession(roleName: string): Promise<{ token: string; userId: string }> {
  const role = await prisma.role.findUnique({ where: { name: roleName } });
  if (!role) {
    throw new Error(`${roleName} role not found - seed required`);
  }
  const user = await prisma.user.create({
    data: {
      email: `resend-${roleName}-${RUN_ID}@example.com`,
      passwordHash: 'unused-password-auth-bypassed-via-otp',
      roleId: role.id,
      isActive: true,
      failedLoginAttempts: 0,
    },
  });
  createdUserIds.push(user.id);

  const clock = createClock(new Date());
  const { challengeId, code } = await new LoginCodeService(prisma, clock.now).issue(user.id);
  const res = await request(app).post('/admin/auth/verify-2fa').send({ challengeId, code });
  const token: unknown = res.body?.accessToken;
  if (res.status !== 200 || typeof token !== 'string') {
    throw new Error(`verify-2fa failed: ${res.status}`);
  }
  return { token, userId: user.id };
}

/** Source page of a fixture submission: `bespoke` selects a template that carries the quote number. */
type FixtureSourcePage = 'contact' | 'bespoke';

/** Quote number given to the customer record of the n-th fixture. */
function fixtureQuoteNumber(index: number): string {
  return `QT${RUN_ID}${index}`.slice(0, 20);
}

/**
 * Creates a submission whose internal email failed during the outage, with
 * its customer record, and returns the submission id.
 */
async function createFailedSubmission(sourcePage: FixtureSourcePage = 'contact'): Promise<string> {
  const quoteNumber = fixtureQuoteNumber(createdSubmissionIds.length);
  const customer = await prisma.customer.create({
    data: {
      quoteNumber,
      firstName: 'Aoife',
      email: CUSTOMER_EMAIL,
      phone: '0870000000',
      product: 'Garden Room',
      createdBy: 'system',
      sourcePage,
    },
  });
  createdCustomerIds.push(customer.id);

  const submission = await prisma.submission.create({
    data: {
      payload: {
        firstName: 'Aoife',
        lastName: 'Byrne',
        email: CUSTOMER_EMAIL,
        phone: '0870000000',
        preferredProduct: 'Garden Room',
        message: 'Please call me.',
        consent: true,
        sourcePage,
      },
      sourcePageSlug: sourcePage,
      consentFlag: true,
      consentText: 'I consent.',
      ipHash: 'test-ip-hash',
      userAgent: 'vitest',
      createdAt: customer.createdAt,
      emailLog: {
        internal: { status: 'failure', reason: 'SMTP connection not available', attempts: 0 },
        customer: { status: 'success', attempts: 1, sentAt: '2026-11-20T10:00:00.000Z', messageId: '<c@test>' },
        processedAt: '2026-11-20T10:00:00.000Z',
        totalDurationMs: 12,
      },
    },
  });
  createdSubmissionIds.push(submission.id);
  return submission.id;
}

/** Sends the resend request with the given token. */
function resend(id: string, token: string) {
  return request(app).post(`/admin/submissions/${id}/resend-email`).set('Authorization', `Bearer ${token}`);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('POST /admin/submissions/:id/resend-email', () => {
  let admin: { token: string; userId: string };
  let viewer: { token: string; userId: string };

  beforeAll(async () => {
    admin = await createSession('admin');
    viewer = await createSession('viewer');
  });

  beforeEach(() => {
    transportState.mode = 'ok';
    transportState.delayMs = 0;
    transportState.sent = [];
    transportState.maxConcurrent = 0;
    transportState.active = 0;
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
    await prisma.submission.deleteMany({ where: { id: { in: createdSubmissionIds } } }).catch(() => {});
    await prisma.customer.deleteMany({ where: { id: { in: createdCustomerIds } } }).catch(() => {});
    await prisma.refreshToken.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => {});
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } }).catch(() => {});
    await disconnectDb();
  });

  it('resends the internal notification, records it and returns the new result', async () => {
    const id = await createFailedSubmission();

    const res = await resend(id, admin.token);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      submissionId: id,
      internal: { status: 'success', attempts: 1, messageId: expect.any(String) },
      resentAt: expect.any(String),
    });

    // Only the team was emailed: the customer is never contacted again.
    expect(transportState.sent.map((message) => message.to)).toEqual([config.mail.internalTo]);

    // The stored log carries the new internal result and `resentAt`, and
    // keeps the original customer result.
    const stored = await prisma.submission.findUnique({ where: { id } });
    const log = emailLogSchema.parse(stored?.emailLog);
    expect(log.internal.status).toBe('success');
    expect(log.resentAt).toBe(res.body.resentAt);
    expect(log.customer?.status).toBe('success');

    const audit = await prisma.auditLog.findMany({
      where: { userId: admin.userId, action: AUDIT_ACTIONS.SUBMISSION_EMAIL_RESENT, entityId: id },
    });
    expect(audit).toHaveLength(1);
    expect(audit[0]?.entity).toBe('submission');
  });

  it("uses the quote number of the submission's customer record", async () => {
    const quoteNumber = fixtureQuoteNumber(createdSubmissionIds.length);
    const id = await createFailedSubmission('bespoke');

    const res = await resend(id, admin.token);

    expect(res.status).toBe(200);
    expect(transportState.sent).toHaveLength(1);
    expect(transportState.sent[0]?.subject).toContain(quoteNumber);
  });

  it('reports the send outcome even when the audit write fails afterwards', async () => {
    const id = await createFailedSubmission();
    const service = new SubmissionEmailResendService({
      auditLog: {
        log: async () => {
          throw new Error('audit table unavailable');
        },
      },
    });

    const result = await service.resend(id, { userId: admin.userId, ipAddress: '127.0.0.1', userAgent: null });

    expect(result.internal.status).toBe('success');
    const stored = await prisma.submission.findUnique({ where: { id } });
    expect(emailLogSchema.parse(stored?.emailLog).resentAt).toBe(result.resentAt);
  });

  it('reports a failed resend with 502 and records it', async () => {
    const id = await createFailedSubmission();
    transportState.mode = 'fail';

    const res = await resend(id, admin.token);

    expect(res.status).toBe(502);
    expect(res.body).toMatchObject({ submissionId: id, internal: { status: 'failure', attempts: 1 } });

    const stored = await prisma.submission.findUnique({ where: { id } });
    const log = emailLogSchema.parse(stored?.emailLog);
    expect(log.internal.status).toBe('failure');
    expect(log.resentAt).toBe(res.body.resentAt);
  });

  it('responds 404 for an unknown submission', async () => {
    const res = await resend('00000000-0000-4000-8000-000000000000', admin.token);

    expect(res.status).toBe(404);
    // The route's own answer, not the generic not-found handler's.
    expect(res.body.message).toBe('Submission not found');
    expect(transportState.sent).toEqual([]);
  });

  it('responds 400 for a malformed id', async () => {
    const res = await resend('not-a-uuid', admin.token);

    expect(res.status).toBe(400);
    expect(transportState.sent).toEqual([]);
  });

  it('responds 403 to a role without the submissions export permission', async () => {
    const id = await createFailedSubmission();

    const res = await resend(id, viewer.token);

    expect(res.status).toBe(403);
    expect(transportState.sent).toEqual([]);
  });

  it('responds 401 without a token', async () => {
    const id = await createFailedSubmission();

    const res = await request(app).post(`/admin/submissions/${id}/resend-email`);

    expect(res.status).toBe(401);
  });

  it('sends one resend at a time', async () => {
    const ids = [await createFailedSubmission(), await createFailedSubmission(), await createFailedSubmission()];
    transportState.delayMs = 30;

    const responses = await Promise.all(ids.map((id) => resend(id, admin.token)));

    expect(responses.map((res) => res.status)).toEqual([200, 200, 200]);
    expect(transportState.sent).toHaveLength(3);
    expect(transportState.maxConcurrent).toBe(1);
  });
});
