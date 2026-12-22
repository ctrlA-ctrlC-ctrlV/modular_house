/**
 * Email delivery task E10: persisted system alert and its admin endpoint.
 * =============================================================================
 *
 * PURPOSE:
 * Verifies that the system alert channel keeps exactly one active
 * `email-delivery` row while email delivery is down and resolves it on
 * recovery, and that `GET /admin/system-alerts/active` serves the active
 * alerts to authenticated admins only.
 *
 * COVERAGE:
 * - `down` opens one row; a repeated `down` does not open a second one.
 * - `degraded` writes nothing.
 * - `recovered` resolves the open row (state and `resolvedAt`).
 * - The endpoint answers 401 without a token or with an invalid one, and
 *   lists the active alert (plain-language message, timestamps, no
 *   technical fields) for an authenticated admin.
 *
 * Runs against the local test database on port 5434. Every test starts and
 * ends with no `email-delivery` alert rows.
 *
 * =============================================================================
 */

import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma, disconnectDb } from '../helpers/db.js';
import { createClock } from '../helpers/clock.js';
import { LoginCodeService } from '../../src/services/loginCode.js';
import {
  EMAIL_DELIVERY_ALERT_KIND,
  EMAIL_DELIVERY_ALERT_MESSAGE,
  SystemAlertChannel,
  type SystemAlertStore,
  type EmailHealthEvent,
  type EmailHealthEventType,
} from '../../src/services/email-health/index.js';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const LAST_SUCCESS_AT = new Date('2026-12-22T09:00:00.000Z');

/** Builds an event of the given type with representative values. */
function makeEvent(type: EmailHealthEventType, occurredAt = new Date()): EmailHealthEvent {
  return {
    type,
    occurredAt,
    consecutiveFailures: type === 'recovered' ? 0 : 3,
    lastError: type === 'recovered' ? null : { code: 'EAUTH', responseCode: 535 },
    lastSuccessAt: LAST_SUCCESS_AT,
  };
}

/** Removes every email delivery alert row, so tests do not see each other's rows. */
async function clearEmailDeliveryAlerts(): Promise<void> {
  await prisma.systemAlert.deleteMany({ where: { kind: EMAIL_DELIVERY_ALERT_KIND } });
}

/** Id of the user created by `createAuthenticatedSession`, removed afterwards. */
let sessionUserId: string | undefined;

/**
 * Completes login and two-factor verification for a fresh `admin` user and
 * returns the bearer access token.
 */
async function createAuthenticatedSession(): Promise<string> {
  const role = await prisma.role.findUnique({ where: { name: 'admin' } });
  if (!role) {
    throw new Error('admin role not found - seed required');
  }

  const user = await prisma.user.create({
    data: {
      email: `system-alerts-${Date.now()}@example.com`,
      passwordHash: 'unused-password-auth-bypassed-via-otp',
      roleId: role.id,
      isActive: true,
      failedLoginAttempts: 0,
    },
  });
  sessionUserId = user.id;

  const clock = createClock(new Date());
  const { challengeId, code } = await new LoginCodeService(prisma, clock.now).issue(user.id);
  const res = await request(app).post('/admin/auth/verify-2fa').send({ challengeId, code });
  const token: unknown = res.body?.accessToken;
  if (res.status !== 200 || typeof token !== 'string') {
    throw new Error(`verify-2fa failed: ${res.status}`);
  }
  return token;
}

// ---------------------------------------------------------------------------
// SystemAlertChannel
// ---------------------------------------------------------------------------

describe('SystemAlertChannel', () => {
  beforeEach(clearEmailDeliveryAlerts);
  afterAll(clearEmailDeliveryAlerts);

  it('is named "system-alert"', () => {
    expect(new SystemAlertChannel().name).toBe('system-alert');
  });

  it('opens exactly one active row on down, even when down repeats', async () => {
    const channel = new SystemAlertChannel();

    await channel.notify(makeEvent('down'));
    await channel.notify(makeEvent('down'));

    const rows = await prisma.systemAlert.findMany({ where: { kind: EMAIL_DELIVERY_ALERT_KIND } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      state: 'active',
      message: EMAIL_DELIVERY_ALERT_MESSAGE,
      lastSuccessAt: LAST_SUCCESS_AT,
      resolvedAt: null,
    });
  });

  it('writes nothing on degraded', async () => {
    await new SystemAlertChannel().notify(makeEvent('degraded'));

    expect(await prisma.systemAlert.count({ where: { kind: EMAIL_DELIVERY_ALERT_KIND } })).toBe(0);
  });

  it('resolves the open row on recovered', async () => {
    const channel = new SystemAlertChannel();
    const recoveredAt = new Date('2026-12-22T11:00:00.000Z');

    await channel.notify(makeEvent('down'));
    await channel.notify(makeEvent('recovered', recoveredAt));

    const rows = await prisma.systemAlert.findMany({ where: { kind: EMAIL_DELIVERY_ALERT_KIND } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ state: 'resolved', resolvedAt: recoveredAt });
  });

  it('opens a new row for an outage after a recovery', async () => {
    const channel = new SystemAlertChannel();

    await channel.notify(makeEvent('down'));
    await channel.notify(makeEvent('recovered'));
    await channel.notify(makeEvent('down'));

    const states = (
      await prisma.systemAlert.findMany({
        where: { kind: EMAIL_DELIVERY_ALERT_KIND },
        orderBy: { raisedAt: 'asc' },
      })
    ).map((row) => row.state);
    expect(states.sort()).toEqual(['active', 'resolved']);
  });
});

// ---------------------------------------------------------------------------
// GET /admin/system-alerts/active
// ---------------------------------------------------------------------------

describe('SystemAlertChannel ordering', () => {
  it('applies a recovered report only after an earlier down report has been stored', async () => {
    // Store whose raise completes only when released, so a resolve issued
    // meanwhile would overtake it without serialisation.
    const order: string[] = [];
    let releaseRaise: () => void = () => undefined;
    const raiseGate = new Promise<void>((resolve) => {
      releaseRaise = resolve;
    });
    const store: SystemAlertStore = {
      raise: async () => {
        await raiseGate;
        order.push('raise');
        return {
          id: '5c0f6c2e-8d1a-4c3b-9f7e-2a6b1d4e8f01',
          kind: EMAIL_DELIVERY_ALERT_KIND,
          state: 'active',
          message: EMAIL_DELIVERY_ALERT_MESSAGE,
          lastSuccessAt: null,
          raisedAt: new Date(),
          resolvedAt: null,
        };
      },
      resolve: async () => {
        order.push('resolve');
        return 0;
      },
    };
    const channel = new SystemAlertChannel(store);

    const down = channel.notify(makeEvent('down'));
    const recovered = channel.notify(makeEvent('recovered'));
    releaseRaise();
    await Promise.all([down, recovered]);

    expect(order).toEqual(['raise', 'resolve']);
  });
});

describe('GET /admin/system-alerts/active', () => {
  let accessToken: string;

  beforeAll(async () => {
    accessToken = await createAuthenticatedSession();
  });

  beforeEach(clearEmailDeliveryAlerts);

  afterAll(async () => {
    await clearEmailDeliveryAlerts();
    if (sessionUserId !== undefined) {
      // Sessions and audit rows reference the user, so they go first.
      const userId = sessionUserId;
      await prisma.refreshToken.deleteMany({ where: { userId } }).catch(() => {});
      await prisma.auditLog.deleteMany({ where: { userId } }).catch(() => {});
      await prisma.user.delete({ where: { id: userId } }).catch(() => {});
    }
    await disconnectDb();
  });

  it('responds 401 without a token', async () => {
    const res = await request(app).get('/admin/system-alerts/active');

    expect(res.status).toBe(401);
  });

  it('responds 401 with an invalid token', async () => {
    const res = await request(app)
      .get('/admin/system-alerts/active')
      .set('Authorization', 'Bearer invalid-token-string');

    expect(res.status).toBe(401);
  });

  it('returns an empty list when no alert is active', async () => {
    const res = await request(app)
      .get('/admin/system-alerts/active')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ alerts: [] });
  });

  it('lists the active alert with plain-language fields only', async () => {
    await new SystemAlertChannel().notify(makeEvent('down'));

    const res = await request(app)
      .get('/admin/system-alerts/active')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.alerts).toHaveLength(1);
    const alert: unknown = res.body.alerts[0];
    expect(alert).toEqual({
      id: expect.any(String),
      kind: EMAIL_DELIVERY_ALERT_KIND,
      message: EMAIL_DELIVERY_ALERT_MESSAGE,
      raisedAt: expect.any(String),
      lastSuccessAt: LAST_SUCCESS_AT.toISOString(),
    });
    expect(JSON.stringify(res.body)).not.toMatch(/EAUTH|535/);
  });

  it('omits resolved alerts', async () => {
    const channel = new SystemAlertChannel();
    await channel.notify(makeEvent('down'));
    await channel.notify(makeEvent('recovered'));

    const res = await request(app)
      .get('/admin/system-alerts/active')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.body).toEqual({ alerts: [] });
  });
});
