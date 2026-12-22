/**
 * Tests for GET /health/email (task E11).
 * =============================================================================
 *
 * PURPOSE:
 * Verifies the email health endpoint that an external uptime checker polls:
 * it requires the health-check token or an admin access token, maps the
 * transport state to 200 or 503, exposes no secret or message text, and
 * cannot flood the SMTP provider however often it is polled.
 *
 * COVERAGE:
 * - 401 without a token, with a wrong token, and with an invalid JWT.
 * - 200 with the health-check token or an admin JWT while the state is up.
 * - 503 while the state is down, and 503 with state `unknown` when the
 *   verification does not settle within the route's time limit.
 * - The body has exactly the documented fields; the error is a code only.
 * - Two quick calls trigger one verification.
 * - `GET /health` is unchanged and still public.
 *
 * ISOLATION:
 * The router is mounted on a bare Express app with a real
 * `MailTransportHealth` over a scripted verification and a fake clock, so no
 * SMTP connection is opened. The main application is used only to confirm
 * that `/health` and the mount of `/health/email` behave as documented.
 *
 * =============================================================================
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app.js';
import { config } from '../config/env.js';
import { MailTransportHealth, type MailTransportState } from '../services/mail-transport-health.js';
import { mailer, type MailClock } from '../services/mailer.js';
import { createEmailHealthRouter, type EmailHealthSource } from './health-email.js';

// ---------------------------------------------------------------------------
// Test doubles and fixtures
// ---------------------------------------------------------------------------

const HEALTH_TOKEN = 'health-check-token-0123456789abcdef';
const TTL_MS = 60_000;

/** Fake clock with a settable time. */
class FakeClock implements MailClock {
  constructor(private time = Date.parse('2026-12-22T10:00:00.000Z')) {}

  now(): number {
    return this.time;
  }

  async sleep(ms: number): Promise<void> {
    this.time += ms;
  }
}

/** Verification that follows a script of outcomes and counts its calls. */
class ScriptedVerify {
  calls = 0;

  constructor(private readonly outcomes: (Error | 'ok')[] = []) {}

  readonly run = async (): Promise<void> => {
    this.calls += 1;
    const outcome = this.outcomes.shift() ?? 'ok';
    if (outcome !== 'ok') {
      throw outcome;
    }
  };
}

/** Builds an error shaped like a Nodemailer SMTP failure. */
function smtpError(code: string, responseCode?: number): Error {
  return Object.assign(new Error(`${code} failed for user mailer@example.test on mail.example.test`), {
    code,
    responseCode,
  });
}

/** Mounts the router on a bare app over a scripted health tracker. */
function createTestApp(verify: ScriptedVerify, settings: { token: string | undefined } = { token: HEALTH_TOKEN }) {
  const { token } = settings;
  const health = new MailTransportHealth({ verify: verify.run, clock: new FakeClock(), ttlMs: TTL_MS, intervalMs: 300_000 });
  const testApp = express();
  testApp.use('/health/email', createEmailHealthRouter({ health, token }));
  return { testApp, health };
}

/** Signs an admin access token with the application's secret. */
function adminJwt(): string {
  return jwt.sign(
    { userId: '00000000-0000-4000-8000-000000000001', email: 'admin@example.test', role: 'admin', permissions: [] },
    config.security.jwtSecret,
    { expiresIn: '5m' }
  );
}

// ---------------------------------------------------------------------------
// Authentication
// ---------------------------------------------------------------------------

describe('GET /health/email authentication', () => {
  it('responds 401 without a token', async () => {
    const { testApp } = createTestApp(new ScriptedVerify());

    await request(testApp).get('/health/email').expect(401);
  });

  it('responds 401 with a wrong token', async () => {
    const { testApp } = createTestApp(new ScriptedVerify());

    await request(testApp).get('/health/email').set('Authorization', 'Bearer wrong-token').expect(401);
  });

  it('responds 401 to any bearer value when no health-check token is configured, unless it is an admin JWT', async () => {
    const { testApp } = createTestApp(new ScriptedVerify(), { token: undefined });

    await request(testApp).get('/health/email').set('Authorization', `Bearer ${HEALTH_TOKEN}`).expect(401);
    await request(testApp).get('/health/email').set('Authorization', `Bearer ${adminJwt()}`).expect(200);
  });

  it('accepts the health-check token', async () => {
    const { testApp } = createTestApp(new ScriptedVerify());

    await request(testApp).get('/health/email').set('Authorization', `Bearer ${HEALTH_TOKEN}`).expect(200);
  });

  it('accepts an admin access token', async () => {
    const { testApp } = createTestApp(new ScriptedVerify());

    await request(testApp).get('/health/email').set('Authorization', `Bearer ${adminJwt()}`).expect(200);
  });
});

// ---------------------------------------------------------------------------
// Status mapping and body
// ---------------------------------------------------------------------------

describe('GET /health/email status and body', () => {
  it('responds 200 with the documented fields while the transport is up', async () => {
    const { testApp } = createTestApp(new ScriptedVerify());

    const res = await request(testApp).get('/health/email').set('Authorization', `Bearer ${HEALTH_TOKEN}`);

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toEqual({
      state: 'up',
      lastSuccessAt: null,
      lastVerifiedAt: '2026-12-22T10:00:00.000Z',
      consecutiveFailures: 0,
      lastErrorCode: null,
    });
  });

  it('responds 503 with the SMTP code only while the transport is down', async () => {
    const { testApp } = createTestApp(new ScriptedVerify([smtpError('EAUTH', 535)]));

    const res = await request(testApp).get('/health/email').set('Authorization', `Bearer ${HEALTH_TOKEN}`);

    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ state: 'down', consecutiveFailures: 1, lastErrorCode: '535' });
  });

  it('reports the error code when no SMTP code is known', async () => {
    const { testApp } = createTestApp(new ScriptedVerify([smtpError('ECONNREFUSED')]));

    const res = await request(testApp).get('/health/email').set('Authorization', `Bearer ${HEALTH_TOKEN}`);

    expect(res.body.lastErrorCode).toBe('ECONNREFUSED');
  });

  it('responds 503 with state unknown when the verification does not settle in time', async () => {
    // A source whose verification never settles keeps the state unknown.
    const source: EmailHealthSource = {
      probe: () => new Promise<MailTransportState>(() => undefined),
      snapshot: () => ({
        state: 'unknown',
        lastVerifiedAt: null,
        lastSuccessAt: null,
        lastError: null,
        consecutiveFailures: 0,
      }),
    };
    const testApp = express();
    testApp.use('/health/email', createEmailHealthRouter({ health: source, token: HEALTH_TOKEN, probeTimeoutMs: 20 }));

    const res = await request(testApp).get('/health/email').set('Authorization', `Bearer ${HEALTH_TOKEN}`);

    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ state: 'unknown', lastVerifiedAt: null, lastErrorCode: null });
  });

  it('exposes no message text, host, user or credential', async () => {
    const { testApp } = createTestApp(new ScriptedVerify([smtpError('EAUTH', 535)]));

    const res = await request(testApp).get('/health/email').set('Authorization', `Bearer ${HEALTH_TOKEN}`);

    expect(Object.keys(res.body).sort()).toEqual(
      ['consecutiveFailures', 'lastErrorCode', 'lastSuccessAt', 'lastVerifiedAt', 'state'].sort()
    );
    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(/example\.test|failed for|mailer@/);
    expect(body).not.toContain(HEALTH_TOKEN);
  });

  it('triggers one verification for two quick calls', async () => {
    const verify = new ScriptedVerify([smtpError('ECONNREFUSED'), smtpError('ECONNREFUSED')]);
    const { testApp } = createTestApp(verify);

    await request(testApp).get('/health/email').set('Authorization', `Bearer ${HEALTH_TOKEN}`);
    await request(testApp).get('/health/email').set('Authorization', `Bearer ${HEALTH_TOKEN}`);

    expect(verify.calls).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Application wiring
// ---------------------------------------------------------------------------

describe('application wiring', () => {
  it('leaves GET /health public and unchanged', async () => {
    const res = await request(app).get('/health').expect(200);

    expect(Object.keys(res.body).sort()).toEqual(['environment', 'status', 'time', 'uptime']);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mounts GET /health/email behind authentication', async () => {
    await request(app).get('/health/email').expect(401);
  });

  it("answers from the shared mailer's health, read per request", async () => {
    // A separate tracker supplies an `up` snapshot; the shared tracker's
    // methods are replaced, so no SMTP verification runs.
    const upHealth = new MailTransportHealth({
      verify: async () => undefined,
      clock: new FakeClock(),
      ttlMs: TTL_MS,
      intervalMs: 300_000,
    });
    await upHealth.probe();
    const probe = vi.spyOn(mailer.health, 'probe').mockResolvedValue('up');
    vi.spyOn(mailer.health, 'snapshot').mockReturnValue(upHealth.snapshot());

    const res = await request(app).get('/health/email').set('Authorization', `Bearer ${adminJwt()}`);

    expect(res.status).toBe(200);
    expect(res.body.state).toBe('up');
    expect(probe).toHaveBeenCalledTimes(1);
  });
});
