/**
 * Unit tests for EmailHealthMonitor (task E08).
 * =============================================================================
 *
 * PURPOSE:
 * Verifies the alerting rules of plan.md, section 4: `degraded` on the first
 * failure, `down` once the failure threshold is reached or a periodic check
 * fails, `down` repeated no more often than once per cooldown, `recovered` on
 * the first success after `down`, and channel isolation.
 *
 * COVERAGE:
 * - Threshold: `down` is raised on the Nth consecutive failure, not before.
 * - Periodic check: a failed periodic verification raises `down` at once.
 * - Cooldown: no second `down` inside it, one after it.
 * - Recovery: `recovered` follows `down`; a success after `degraded` alone
 *   raises nothing.
 * - Isolation: a channel that throws or rejects is logged, and the other
 *   channels still receive the event.
 * - The event carries codes only, and `attach()` returns a detach function.
 *
 * ISOLATION:
 * The monitor is driven by a real `MailTransportHealth` over a scripted
 * verification and a fake clock; channels and the logger are recording
 * doubles. No SMTP connection, network or timers are used.
 *
 * =============================================================================
 */

import { describe, it, expect } from 'vitest';
import { MailTransportHealth } from '../../mail-transport-health.js';
import type { MailClock } from '../../mailer.js';
import {
  EmailHealthMonitor,
  type EmailHealthAlertChannel,
  type EmailHealthEvent,
  type EmailHealthEventType,
  type EmailHealthLogger,
} from '../index.js';

// ---------------------------------------------------------------------------
// Test doubles, typed against the real interfaces
// ---------------------------------------------------------------------------

/** Fake clock with a settable time. */
class FakeClock implements MailClock {
  constructor(private time = 1_000_000) {}

  now(): number {
    return this.time;
  }

  advance(ms: number): void {
    this.time += ms;
  }

  async sleep(ms: number): Promise<void> {
    this.time += ms;
  }
}

/** Channel double that records the events it receives. */
class RecordingChannel implements EmailHealthAlertChannel {
  readonly events: EmailHealthEvent[] = [];

  constructor(readonly name = 'recording') {}

  async notify(event: EmailHealthEvent): Promise<void> {
    this.events.push(event);
  }

  types(): EmailHealthEventType[] {
    return this.events.map((event) => event.type);
  }
}

/** Channel double that always fails, synchronously or asynchronously. */
class FailingChannel implements EmailHealthAlertChannel {
  readonly name = 'failing';

  constructor(private readonly mode: 'throw' | 'reject') {}

  notify(_event: EmailHealthEvent): Promise<void> {
    if (this.mode === 'throw') {
      throw new Error('channel threw');
    }
    return Promise.reject(new Error('channel rejected'));
  }
}

/** Logger double that records error entries. */
class RecordingLogger implements EmailHealthLogger {
  readonly errors: object[] = [];

  info(_fields: object, _message: string): void {}

  error(fields: object, _message: string): void {
    this.errors.push(fields);
  }
}

const THRESHOLD = 3;
const COOLDOWN_MS = 3_600_000;

/** Monitor wired to a health tracker whose verification always succeeds. */
function setUp(channels: EmailHealthAlertChannel[] = [new RecordingChannel()]) {
  const clock = new FakeClock();
  const health = new MailTransportHealth({
    verify: async () => undefined,
    clock,
    ttlMs: 60_000,
    intervalMs: 300_000,
  });
  const logger = new RecordingLogger();
  const monitor = new EmailHealthMonitor({
    channels,
    failureThreshold: THRESHOLD,
    cooldownMs: COOLDOWN_MS,
    clock,
    logger,
  });
  monitor.attach(health);
  return { clock, health, monitor, logger };
}

/** Records one failed send with representative error codes. */
function failSend(health: MailTransportHealth): void {
  health.recordSendResult({ success: false, error: 'auth failed for x@example.test', code: 'EAUTH', responseCode: 535 });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('EmailHealthMonitor', () => {
  it('raises degraded on the first failure and down when the threshold is reached', async () => {
    const channel = new RecordingChannel();
    const { health, monitor } = setUp([channel]);

    failSend(health);
    await monitor.flush();
    expect(channel.types()).toEqual(['degraded']);

    failSend(health);
    await monitor.flush();
    expect(channel.types()).toEqual(['degraded']);

    failSend(health);
    await monitor.flush();
    expect(channel.types()).toEqual(['degraded', 'down']);
    expect(channel.events[1]).toMatchObject({ type: 'down', consecutiveFailures: THRESHOLD });
  });

  it('raises down at once when a periodic check fails', async () => {
    const channel = new RecordingChannel();
    const { monitor } = setUp([channel]);
    const health = new MailTransportHealth({
      verify: async () => {
        throw Object.assign(new Error('connect refused'), { code: 'ECONNREFUSED' });
      },
      clock: new FakeClock(),
      ttlMs: 60_000,
      intervalMs: 300_000,
    });
    monitor.attach(health);

    await health.runPeriodicCheck();
    await monitor.flush();

    expect(channel.types()).toEqual(['degraded', 'down']);
    expect(channel.events[1]).toMatchObject({ consecutiveFailures: 1, lastError: { code: 'ECONNREFUSED' } });
  });

  it('does not repeat down inside the cooldown, and repeats it once the cooldown has passed', async () => {
    const channel = new RecordingChannel();
    const { clock, health, monitor } = setUp([channel]);
    for (let i = 0; i < THRESHOLD; i += 1) {
      failSend(health);
    }
    await monitor.flush();

    clock.advance(COOLDOWN_MS - 1);
    failSend(health);
    await monitor.flush();
    expect(channel.types()).toEqual(['degraded', 'down']);

    clock.advance(1);
    failSend(health);
    failSend(health);
    await monitor.flush();
    expect(channel.types()).toEqual(['degraded', 'down', 'down']);
  });

  it('raises recovered on the first success after down, once', async () => {
    const channel = new RecordingChannel();
    const { clock, health, monitor } = setUp([channel]);
    for (let i = 0; i < THRESHOLD; i += 1) {
      failSend(health);
    }
    clock.advance(1_000);
    health.recordSendResult({ success: true });
    health.recordSendResult({ success: true });
    await monitor.flush();

    expect(channel.types()).toEqual(['degraded', 'down', 'recovered']);
    expect(channel.events[2]).toMatchObject({
      consecutiveFailures: 0,
      lastError: null,
      lastSuccessAt: new Date(clock.now()),
    });
  });

  it('raises nothing on a success after degraded alone, and degraded again on the next failure', async () => {
    const channel = new RecordingChannel();
    const { health, monitor } = setUp([channel]);

    failSend(health);
    health.recordSendResult({ success: true });
    failSend(health);
    await monitor.flush();

    expect(channel.types()).toEqual(['degraded', 'degraded']);
  });

  it('starts a new cooldown after recovery, so the next outage alerts at once', async () => {
    const channel = new RecordingChannel();
    const { health, monitor } = setUp([channel]);
    for (let i = 0; i < THRESHOLD; i += 1) {
      failSend(health);
    }
    health.recordSendResult({ success: true });
    for (let i = 0; i < THRESHOLD; i += 1) {
      failSend(health);
    }
    await monitor.flush();

    expect(channel.types()).toEqual(['degraded', 'down', 'recovered', 'degraded', 'down']);
  });

  it('logs a channel that throws or rejects and still delivers to the other channels', async () => {
    const recording = new RecordingChannel();
    const { health, monitor, logger } = setUp([
      new FailingChannel('throw'),
      new FailingChannel('reject'),
      recording,
    ]);

    failSend(health);
    await monitor.flush();

    expect(recording.types()).toEqual(['degraded']);
    expect(logger.errors).toEqual([
      { alert: 'email-health', channel: 'failing', event: 'degraded', error: 'channel threw' },
      { alert: 'email-health', channel: 'failing', event: 'degraded', error: 'channel rejected' },
    ]);
  });

  it('settles every delivery even when the failure log itself throws', async () => {
    const recording = new RecordingChannel();
    const clock = new FakeClock();
    const health = new MailTransportHealth({ verify: async () => undefined, clock, ttlMs: 1, intervalMs: 1 });
    const throwingLogger: EmailHealthLogger = {
      info: () => undefined,
      error: () => {
        throw new Error('logger failure');
      },
    };
    const monitor = new EmailHealthMonitor({
      channels: [new FailingChannel('reject'), recording],
      clock,
      logger: throwingLogger,
    });
    monitor.attach(health);

    failSend(health);

    await expect(monitor.flush()).resolves.toBeUndefined();
    expect(recording.types()).toEqual(['degraded']);
  });

  it('never lets a failing channel reach the sender', async () => {
    const { health } = setUp([new FailingChannel('throw')]);

    expect(() => failSend(health)).not.toThrow();
  });

  it('passes the failure codes on, but not the error message', async () => {
    const channel = new RecordingChannel();
    const { health, monitor } = setUp([channel]);

    failSend(health);
    await monitor.flush();

    expect(channel.events[0]?.lastError).toEqual({ code: 'EAUTH', responseCode: 535 });
    expect(JSON.stringify(channel.events)).not.toContain('example.test');
  });

  it('stops following the health tracker once detached', async () => {
    const channel = new RecordingChannel();
    const clock = new FakeClock();
    const health = new MailTransportHealth({ verify: async () => undefined, clock, ttlMs: 1, intervalMs: 1 });
    const monitor = new EmailHealthMonitor({ channels: [channel], clock, logger: new RecordingLogger() });

    const detach = monitor.attach(health);
    detach();
    failSend(health);
    await monitor.flush();

    expect(channel.events).toEqual([]);
  });

  it('uses a threshold of 3 and a cooldown of one hour by default', async () => {
    const channel = new RecordingChannel();
    const clock = new FakeClock();
    const health = new MailTransportHealth({ verify: async () => undefined, clock, ttlMs: 1, intervalMs: 1 });
    const monitor = new EmailHealthMonitor({ channels: [channel], clock, logger: new RecordingLogger() });
    monitor.attach(health);

    for (let i = 0; i < 4; i += 1) {
      failSend(health);
    }
    clock.advance(3_600_000);
    failSend(health);
    await monitor.flush();

    expect(channel.types()).toEqual(['degraded', 'down', 'down']);
  });
});
