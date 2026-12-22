/**
 * Unit tests for MailTransportHealth and its use by MailerService (task E04).
 * =============================================================================
 *
 * PURPOSE:
 * Verifies that transport readiness is re-checked instead of being cached
 * for the life of the process (cause A in plan.md, section 2), that
 * verification honours its TTL, and that listeners hear about changes of
 * state only.
 *
 * COVERAGE:
 * - Regression for cause A: a failed boot verification is followed by a
 *   successful `ensureReady()` once the transport recovers.
 * - The TTL is honoured with a fake clock; a `down` state re-verifies at once.
 * - A failed send moves the state to `down`; a successful send to `up`.
 * - Listeners are told about changes of state only, not about every check.
 * - Concurrent checks share one verification; the periodic check is
 *   started, unref'd and stopped.
 *
 * ISOLATION:
 * No SMTP connection or network access: the transport and clock are fakes,
 * and `nodemailer` is stubbed so that importing `mailer.ts` (which builds the
 * module-level singleton) opens nothing.
 *
 * =============================================================================
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import type { SendMailOptions } from 'nodemailer';

vi.mock('nodemailer', () => ({
  default: {
    createTransport: () => ({
      verify: () => Promise.resolve(true),
      sendMail: () => Promise.resolve({ messageId: '<stub@test>' }),
      close: () => undefined,
    }),
  },
}));

import {
  MailTransportHealth,
  type MailTransportOutcome,
  type MailTransportStateChange,
} from '../mail-transport-health.js';
import {
  MailerService,
  type MailClock,
  type MailTransport,
  type MailTransportSendInfo,
} from '../mailer.js';

// ---------------------------------------------------------------------------
// Test doubles, typed against the real interfaces
// ---------------------------------------------------------------------------

/** Fake clock with a settable time; sleeps advance it without waiting. */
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

/**
 * Scripted verification: each call consumes the next outcome (`'ok'` or an
 * error); when the script is empty, verification succeeds.
 */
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

/**
 * Verification that stays pending until `release()` is called, for tests
 * that act while a verification is in progress.
 */
class DeferredVerify {
  calls = 0;
  private readonly pending: (() => void)[] = [];

  readonly run = (): Promise<void> => {
    this.calls += 1;
    return new Promise<void>((resolve) => {
      this.pending.push(resolve);
    });
  };

  /** Lets the oldest pending verification succeed. */
  release(): void {
    this.pending.shift()?.();
  }
}

/** Fake transport whose verify and send outcomes are scripted. */
class FakeTransport implements MailTransport {
  verifyCalls = 0;

  constructor(
    private readonly verifyOutcomes: (Error | 'ok')[] = [],
    private readonly sendOutcomes: (Error | 'ok')[] = []
  ) {}

  async sendMail(_options: SendMailOptions): Promise<MailTransportSendInfo> {
    const outcome = this.sendOutcomes.shift() ?? 'ok';
    if (outcome !== 'ok') {
      throw outcome;
    }
    return { messageId: '<sent@test>' };
  }

  async verify(): Promise<true> {
    this.verifyCalls += 1;
    const outcome = this.verifyOutcomes.shift() ?? 'ok';
    if (outcome !== 'ok') {
      throw outcome;
    }
    return true;
  }

  close(): void {}
}

/** Builds an error shaped like a Nodemailer SMTP failure. */
function smtpError(code: string, responseCode?: number): Error {
  return Object.assign(new Error(`${code} failure`), { code, responseCode });
}

const TTL_MS = 60_000;

/** Lets pending promise callbacks, such as a background verification, settle. */
function flushBackgroundWork(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

/** Creates a health tracker over a scripted verification and a fake clock. */
function createHealth(verify: ScriptedVerify, clock = new FakeClock()): MailTransportHealth {
  return new MailTransportHealth({ verify: verify.run, clock, ttlMs: TTL_MS, intervalMs: 300_000 });
}

afterEach(() => {
  vi.useRealTimers();
});

// ---------------------------------------------------------------------------
// Regression for cause A, through MailerService
// ---------------------------------------------------------------------------

describe('MailerService readiness (cause A regression)', () => {
  it('re-verifies after a failed boot verification and reports ready once the transport recovers', async () => {
    const transport = new FakeTransport([smtpError('ECONNREFUSED'), 'ok']);
    const mailer = new MailerService({ transportFactory: () => transport, clock: new FakeClock() });

    // The boot verification (started by the constructor) fails.
    await expect(mailer.ensureReady()).resolves.toBe(false);
    expect(mailer.ready).toBe(false);

    // The next readiness check verifies again instead of reusing the failure.
    await expect(mailer.ensureReady()).resolves.toBe(true);
    expect(mailer.ready).toBe(true);
    expect(transport.verifyCalls).toBe(2);
  });

  it('marks the transport down after a failed send and re-verifies on the next readiness check', async () => {
    const transport = new FakeTransport([], [smtpError('EAUTH', 535)]);
    const mailer = new MailerService({ transportFactory: () => transport, clock: new FakeClock() });
    await mailer.ensureReady();

    const result = await mailer.sendEmail({ to: 'team@example.test', subject: 's', text: 't' });

    expect(result.success).toBe(false);
    expect(mailer.health.snapshot().state).toBe('down');
    await expect(mailer.ensureReady()).resolves.toBe(true);
    expect(transport.verifyCalls).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// MailTransportHealth
// ---------------------------------------------------------------------------

describe('MailTransportHealth', () => {
  it('starts unknown and becomes up after a successful check', async () => {
    const health = createHealth(new ScriptedVerify());

    expect(health.snapshot().state).toBe('unknown');
    await expect(health.check()).resolves.toBe('up');
    expect(health.snapshot()).toMatchObject({ state: 'up', consecutiveFailures: 0, lastError: null });
  });

  it('honours the TTL: no new verification while a success is fresh, one after it expires', async () => {
    const verify = new ScriptedVerify();
    const clock = new FakeClock();
    const health = createHealth(verify, clock);

    await health.check();
    clock.advance(TTL_MS - 1);
    await health.check();
    expect(verify.calls).toBe(1);

    clock.advance(1);
    await health.check();
    await flushBackgroundWork();
    expect(verify.calls).toBe(2);
  });

  it('treats a stale up as ready and re-verifies in the background', async () => {
    const verify = new ScriptedVerify(['ok', smtpError('ETIMEDOUT')]);
    const clock = new FakeClock();
    const health = createHealth(verify, clock);
    await health.check();

    clock.advance(TTL_MS);
    // The send is not held back by a stale result, even if the refresh fails.
    await expect(health.check()).resolves.toBe('up');

    await flushBackgroundWork();
    expect(verify.calls).toBe(2);
    expect(health.snapshot().state).toBe('down');
  });

  it('re-verifies at once when the state is down, regardless of the TTL', async () => {
    const verify = new ScriptedVerify([smtpError('ETIMEDOUT'), 'ok']);
    const health = createHealth(verify);

    await expect(health.check()).resolves.toBe('down');
    await expect(health.check()).resolves.toBe('up');
    expect(verify.calls).toBe(2);
  });

  it('records the failure details and counts consecutive failures', async () => {
    const clock = new FakeClock();
    const health = createHealth(new ScriptedVerify([smtpError('EAUTH', 535), smtpError('EAUTH', 535)]), clock);

    await health.check();
    await health.check();

    const snapshot = health.snapshot();
    expect(snapshot.state).toBe('down');
    expect(snapshot.consecutiveFailures).toBe(2);
    expect(snapshot.lastError).toEqual({ message: 'EAUTH failure', code: 'EAUTH', responseCode: 535 });
    expect(snapshot.lastVerifiedAt).toEqual(new Date(clock.now()));
  });

  it('moves to down after a failed send and back to up after a successful one', async () => {
    const clock = new FakeClock();
    const health = createHealth(new ScriptedVerify(), clock);
    await health.check();

    health.recordSendResult({ success: false, error: 'connection lost' });
    expect(health.snapshot()).toMatchObject({ state: 'down', consecutiveFailures: 1 });

    health.recordSendResult({ success: true });
    expect(health.snapshot()).toMatchObject({
      state: 'up',
      consecutiveFailures: 0,
      lastSuccessAt: new Date(clock.now()),
    });
  });

  it('ignores a send that failed only because the recipient was rejected', async () => {
    const health = createHealth(new ScriptedVerify());
    await health.check();

    health.recordSendResult({
      success: false,
      error: 'Can not send mail - all recipients were rejected',
      code: 'EENVELOPE',
      responseCode: 550,
      recipientRejected: true,
    });

    expect(health.snapshot()).toMatchObject({ state: 'up', consecutiveFailures: 0, lastError: null });
  });

  it('redacts email addresses from the recorded error message', async () => {
    const health = createHealth(new ScriptedVerify([new Error('553 <someone@example.test>: sender rejected')]));

    await health.check();

    expect(health.snapshot().lastError?.message).toBe('553 <[redacted]>: sender rejected');
  });

  it('notifies listeners on changes of state only, not on every check', async () => {
    const clock = new FakeClock();
    const health = createHealth(new ScriptedVerify(['ok', 'ok', smtpError('ECONNRESET'), smtpError('ECONNRESET'), 'ok']), clock);
    const changes: MailTransportStateChange[] = [];
    health.subscribe((change) => changes.push(change));

    // unknown -> up, then a further successful check once the TTL has
    // expired (a background refresh, which is allowed to settle).
    await health.check();
    clock.advance(TTL_MS);
    await health.check();
    await flushBackgroundWork();
    // up -> down (the stale refresh runs in the background), then a second
    // failure while already down.
    clock.advance(TTL_MS);
    await health.check();
    await flushBackgroundWork();
    await health.check();
    // down -> up.
    await health.check();

    expect(changes.map((change) => [change.previous, change.current, change.source])).toEqual([
      ['unknown', 'up', 'check'],
      ['up', 'down', 'check'],
      ['down', 'up', 'check'],
    ]);
  });

  it('stops notifying a listener after it unsubscribes, and isolates a listener that throws', async () => {
    const health = createHealth(new ScriptedVerify());
    const received: string[] = [];
    health.subscribe(() => {
      throw new Error('listener failure');
    });
    const unsubscribe = health.subscribe((change) => received.push(change.current));

    await expect(health.check()).resolves.toBe('up');
    unsubscribe();
    health.recordSendResult({ success: false, error: 'x' });

    expect(received).toEqual(['up']);
  });

  it('shares one verification between concurrent checks', async () => {
    const verify = new ScriptedVerify();
    const health = createHealth(verify);

    const states = await Promise.all([health.check(), health.check(), health.check()]);

    expect(states).toEqual(['up', 'up', 'up']);
    expect(verify.calls).toBe(1);
  });

  it('runs the periodic check on an unref’d timer and stops it', async () => {
    vi.useFakeTimers();
    const verify = new ScriptedVerify();
    const clock = new FakeClock();
    const health = new MailTransportHealth({ verify: verify.run, clock, ttlMs: TTL_MS, intervalMs: 300_000 });

    const timer = health.start();
    expect(timer.hasRef()).toBe(false);

    clock.advance(300_000);
    await vi.advanceTimersByTimeAsync(300_000);
    expect(verify.calls).toBe(1);

    health.stop();
    clock.advance(300_000);
    await vi.advanceTimersByTimeAsync(300_000);
    expect(verify.calls).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// MailTransportHealth.observe (task E08)
// ---------------------------------------------------------------------------

describe('MailTransportHealth.observe', () => {
  it('reports every verification and send outcome, not only changes of state', async () => {
    const health = createHealth(new ScriptedVerify());
    const outcomes: MailTransportOutcome[] = [];
    health.observe((outcome) => outcomes.push(outcome));

    await health.check();
    health.recordSendResult({ success: false, error: 'a', code: 'ECONNRESET' });
    health.recordSendResult({ success: false, error: 'b', code: 'ECONNRESET' });
    health.recordSendResult({ success: true });

    expect(
      outcomes.map((outcome) => [
        outcome.source,
        outcome.periodic,
        outcome.success,
        outcome.snapshot.consecutiveFailures,
      ])
    ).toEqual([
      ['check', false, true, 0],
      ['send', false, false, 1],
      ['send', false, false, 2],
      ['send', false, true, 0],
    ]);
  });

  it('does not report a send that failed only because the recipient was rejected', async () => {
    const health = createHealth(new ScriptedVerify());
    const outcomes: MailTransportOutcome[] = [];
    health.observe((outcome) => outcomes.push(outcome));

    health.recordSendResult({ success: false, error: 'rejected', recipientRejected: true });

    expect(outcomes).toEqual([]);
  });

  it('marks the outcome of a verification started by the periodic timer', async () => {
    vi.useFakeTimers();
    const verify = new ScriptedVerify(['ok', smtpError('ECONNREFUSED')]);
    const clock = new FakeClock();
    const health = new MailTransportHealth({ verify: verify.run, clock, ttlMs: TTL_MS, intervalMs: 300_000 });
    const outcomes: MailTransportOutcome[] = [];
    health.observe((outcome) => outcomes.push(outcome));

    // On demand first, then a stale `up` refreshed by the timer.
    await health.check();
    health.start();
    clock.advance(300_000);
    await vi.advanceTimersByTimeAsync(300_000);
    health.stop();

    expect(outcomes.map((outcome) => [outcome.periodic, outcome.success])).toEqual([
      [false, true],
      [true, false],
    ]);
  });

  it('marks a verification that a periodic tick joins while it runs', async () => {
    const verify = new DeferredVerify();
    const deferredHealth = new MailTransportHealth({
      verify: verify.run,
      clock: new FakeClock(),
      ttlMs: TTL_MS,
      intervalMs: 300_000,
    });
    const outcomes: MailTransportOutcome[] = [];
    deferredHealth.observe((outcome) => outcomes.push(outcome));

    // An on-demand check starts the verification; the periodic tick joins it.
    const started = deferredHealth.check();
    const joined = deferredHealth.runPeriodicCheck();
    verify.release();
    await Promise.all([started, joined]);

    expect(verify.calls).toBe(1);
    expect(outcomes.map((outcome) => [outcome.periodic, outcome.success])).toEqual([[true, true]]);
  });

  it('does not carry a periodic request made during notification over to the next verification', async () => {
    const health = createHealth(new ScriptedVerify([smtpError('ECONNREFUSED'), smtpError('ECONNREFUSED')]));
    const outcomes: MailTransportOutcome[] = [];
    let requested = false;
    health.observe((outcome) => {
      outcomes.push(outcome);
      // Re-entrant periodic request while the first outcome is being recorded.
      if (!requested) {
        requested = true;
        void health.runPeriodicCheck();
      }
    });

    await health.check();
    await flushBackgroundWork();
    await health.check();

    expect(outcomes.map((outcome) => [outcome.periodic, outcome.success])).toEqual([
      [false, false],
      [false, false],
    ]);
  });

  it('stops reporting after the observer is removed, and isolates an observer that throws', async () => {
    const health = createHealth(new ScriptedVerify());
    const received: boolean[] = [];
    health.observe(() => {
      throw new Error('observer failure');
    });
    const remove = health.observe((outcome) => received.push(outcome.success));

    await expect(health.check()).resolves.toBe('up');
    remove();
    health.recordSendResult({ success: false, error: 'x' });

    expect(received).toEqual([true]);
    expect(health.snapshot().state).toBe('down');
  });
});

// ---------------------------------------------------------------------------
// MailTransportHealth.probe (task E11)
// ---------------------------------------------------------------------------

describe('MailTransportHealth.probe', () => {
  it('verifies when the transport has never been verified', async () => {
    const verify = new ScriptedVerify();
    const health = createHealth(verify);

    await expect(health.probe()).resolves.toBe('up');
    expect(verify.calls).toBe(1);
  });

  it('verifies at most once per TTL while the transport is down', async () => {
    const verify = new ScriptedVerify([smtpError('ECONNREFUSED'), smtpError('ECONNREFUSED')]);
    const clock = new FakeClock();
    const health = createHealth(verify, clock);

    await expect(health.probe()).resolves.toBe('down');
    await expect(health.probe()).resolves.toBe('down');
    expect(verify.calls).toBe(1);

    clock.advance(TTL_MS);
    await health.probe();
    expect(verify.calls).toBe(2);
  });

  it('verifies at most once per TTL while the transport is up, and reports later send outcomes', async () => {
    const verify = new ScriptedVerify();
    const clock = new FakeClock();
    const health = createHealth(verify, clock);

    await health.probe();
    health.recordSendResult({ success: false, error: 'connection lost', code: 'ECONNRESET' });

    // Within the TTL: no verification, and the state reflects the failed send.
    await expect(health.probe()).resolves.toBe('down');
    expect(verify.calls).toBe(1);
  });

  it('shares one verification between concurrent probes', async () => {
    const verify = new ScriptedVerify();
    const health = createHealth(verify);

    await Promise.all([health.probe(), health.probe()]);

    expect(verify.calls).toBe(1);
  });
});
