/**
 * Email delivery task E06: auth email uses the shared mailer and fails loudly.
 * =============================================================================
 *
 * PURPOSE:
 * Proves causes B and D of the email delivery outage are fixed
 * (specs/014-info-page/email-delivery/plan.md, section 2) for the three admin
 * authentication emails: the login one-time code, the code resend and the
 * password-reset link.
 *
 * APPROACH:
 * The mailer module is replaced by the REAL `MailerService` wired to a fake
 * transport that rejects every message with `535 authentication failed`. A
 * real `sendEmail()` reports that failure as `{ success: false }` without
 * throwing, so a flow that still relies on `sendEmail()` inside a
 * `try/catch` (cause B) reports success, keeps the code or token, and fails
 * these tests. Both the exported `mailer` singleton and any directly
 * constructed `MailerService` use the failing transport, so no test opens an
 * SMTP connection.
 *
 * COVERAGE:
 * - Login: 503 with a non-technical message, and the issued code rolled back.
 * - Resend: 503, and the new code revoked.
 * - Password reset: the neutral 200, the token revoked, and no
 *   PASSWORD_RESET_REQUESTED audit row.
 * - Cause D: `new MailerService(` appears in no source file but `mailer.ts`.
 *
 * Runs against the local test database on port 5434. A unique
 * `X-Forwarded-For` address isolates this file from the process-wide
 * authentication rate-limit store.
 *
 * =============================================================================
 */

import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import * as argon2 from 'argon2';
import type { MailerDependencies, MailTransport } from '../../src/services/mailer.js';

// Replace the mailer module before the app is imported. The real classes
// are kept; only the transport is swapped for one that always fails.
vi.mock('../../src/services/mailer.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/services/mailer.js')>();

  /** Transport that verifies but rejects every message with SMTP 535. */
  const failingTransport = (): MailTransport => ({
    verify: async () => true,
    sendMail: async () => {
      throw Object.assign(new Error('535 5.7.8 Error: authentication failed'), {
        code: 'EAUTH',
        responseCode: 535,
      });
    },
    close: () => undefined,
  });

  /** Real MailerService whose default transport is the failing one. */
  class FailingMailerService extends actual.MailerService {
    constructor(dependencies: MailerDependencies = {}) {
      super({ transportFactory: failingTransport, ...dependencies });
    }
  }

  return { ...actual, MailerService: FailingMailerService, mailer: new FailingMailerService() };
});

import app from '../../src/app.js';
import { prisma, resetAdminTables, disconnectDb } from '../helpers/db.js';
import { LoginCodeService } from '../../src/services/loginCode.js';
import { AUDIT_ACTIONS } from '../../src/services/auditLog.js';

/** Source directory scanned by the cause-D check. */
const SOURCE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src');

/** Lists every non-test TypeScript file below the given directory. */
async function listSourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__') {
        files.push(...(await listSourceFiles(fullPath)));
      }
    } else if (entry.name.endsWith('.ts') && !/\.(test|spec)\.ts$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

describe('E06: auth email fails loudly through the shared mailer', () => {
  const password = 'ValidPass123!';
  const uniqueIp = '203.0.113.140';
  let userId: string;
  let email: string;

  beforeAll(async () => {
    const role = await prisma.role.findUnique({ where: { name: 'admin' } });
    if (!role) {
      throw new Error('admin role not found - seed required');
    }

    email = `email-delivery-${Date.now()}@example.com`;
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: await argon2.hash(password),
        roleId: role.id,
        isActive: true,
        failedLoginAttempts: 0,
      },
    });
    userId = user.id;
  });

  beforeEach(async () => {
    await resetAdminTables(userId);
    await prisma.refreshToken.deleteMany({ where: { userId } });
    await prisma.auditLog.deleteMany({ where: { userId } });
  });

  afterAll(async () => {
    // Audit rows reference the user, so they are removed first.
    await prisma.auditLog.deleteMany({ where: { userId } }).catch(() => {});
    await prisma.user.delete({ where: { id: userId } }).catch(() => {});
    await disconnectDb();
  });

  it('login: a failed code email returns 503 and rolls back the issued code', async () => {
    const response = await request(app)
      .post('/admin/auth/login')
      .set('X-Forwarded-For', uniqueIp)
      .send({ email, password });

    expect(response.status).toBe(503);
    expect(response.body).not.toHaveProperty('challengeId');
    expect(response.body.message).toMatch(/send|code|email|try/i);
    expect(await prisma.loginCode.count({ where: { userId } })).toBe(0);
  });

  it('resend-code: a failed code email returns 503 and revokes the new code', async () => {
    // Issue a code 61 seconds in the past, so the resend cooldown has passed.
    const issuedAt = new Date(Date.now() - 61_000);
    const { challengeId } = await new LoginCodeService(prisma, () => issuedAt).issue(userId);

    const response = await request(app)
      .post('/admin/auth/resend-code')
      .set('X-Forwarded-For', uniqueIp)
      .send({ challengeId });

    expect(response.status).toBe(503);
    expect(response.body.message).toMatch(/send|code|email|try/i);
    expect(await prisma.loginCode.count({ where: { userId, consumedAt: null } })).toBe(0);
  });

  it('forgot-password: a failed reset email returns the neutral 200, revokes the token and writes no audit row', async () => {
    const response = await request(app)
      .post('/admin/auth/forgot-password')
      .set('X-Forwarded-For', uniqueIp)
      .send({ email });

    expect(response.status).toBe(200);
    expect(response.body.message).toMatch(/account exists|reset link/i);
    expect(await prisma.passwordResetToken.count({ where: { userId } })).toBe(0);
    expect(
      await prisma.auditLog.count({
        where: { userId, action: AUDIT_ACTIONS.PASSWORD_RESET_REQUESTED },
      })
    ).toBe(0);
  });

  it('constructs MailerService only in services/mailer.ts (one mailer per process)', async () => {
    const offenders: string[] = [];
    for (const file of await listSourceFiles(SOURCE_ROOT)) {
      const source = await readFile(file, 'utf8');
      if (source.includes('new MailerService(')) {
        offenders.push(path.relative(SOURCE_ROOT, file).split(path.sep).join('/'));
      }
    }

    expect(offenders).toEqual(['services/mailer.ts']);
  });
});
