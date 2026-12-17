/**
 * prismaClient.test.ts
 *
 * Verifies that the API uses one Prisma client. Every client opens its own
 * connection pool, so a client created per module or per request exhausts the
 * database connections over time.
 */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

/** Counts the clients constructed while the modules below are loaded and used. */
const { clientConstructed } = vi.hoisted(() => ({ clientConstructed: vi.fn() }));

vi.mock('@prisma/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@prisma/client')>()),
  PrismaClient: class {
    constructor() {
      clientConstructed();
    }
  },
}));

const SRC_DIR = path.resolve(import.meta.dirname, '../../src');

describe('shared Prisma client', () => {
  it('is created only by the shared module and the test setup', () => {
    const creators = readdirSync(SRC_DIR, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.ts'))
      .filter((file) => /new PrismaClient\(/.test(readFileSync(path.join(SRC_DIR, file), 'utf8')))
      .map((file) => file.replaceAll('\\', '/'))
      .sort();

    expect(creators).toEqual(['lib/prisma.ts', 'test/globalSetup.ts']);
  });

  it('is reused by the whole application and by every service instance', async () => {
    await import('../../src/app.js');
    const { AuthService } = await import('../../src/services/auth.js');
    const { AuditLogService } = await import('../../src/services/auditLog.js');
    const { LoginCodeService } = await import('../../src/services/loginCode.js');
    const { PasswordResetTokenService } = await import('../../src/services/passwordResetToken.js');
    const { UserPreferenceService } = await import('../../src/services/userPreference.js');

    for (let request = 0; request < 3; request += 1) {
      new AuthService();
      new AuditLogService();
      new LoginCodeService();
      new PasswordResetTokenService();
      new UserPreferenceService();
    }

    expect(clientConstructed).toHaveBeenCalledTimes(1);
  });
});
