/**
 * Unit tests for MailerService with an injected transport (task E03).
 * =============================================================================
 *
 * PURPOSE:
 * Exercises `MailerService` through `MailerDependencies` so that no test
 * opens an SMTP connection or touches the network. A typed fake transport
 * records every message, and a fake clock records retry back-off delays and
 * resolves them immediately.
 *
 * COVERAGE:
 * - The fake transport receives the `from`, `to`, `subject` and attachments
 *   it is given.
 * - A network error (`ECONNRESET`) is retried and stops after 3 attempts,
 *   with exponential back-off delays.
 * - A permanent SMTP rejection (`550`) and an authentication failure (`535`)
 *   are not retried; a temporary rejection (`451`) is.
 *
 * ISOLATION:
 * `nodemailer` is replaced with a stub so that importing `mailer.ts`, which
 * constructs the module-level singleton, cannot open a real connection.
 *
 * =============================================================================
 */

import { describe, it, expect, vi } from 'vitest';
import type { SendMailOptions } from 'nodemailer';

// Replace nodemailer before `mailer.ts` is imported: the module-level
// singleton otherwise creates a pooled SMTP transport and verifies it.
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
  MailerService,
  type MailClock,
  type MailTransport,
  type MailTransportSendInfo,
} from '../mailer.js';
import { EmailDeliveryError } from '../email-delivery-error.js';
import { logger } from '../../middleware/logger.js';

// ---------------------------------------------------------------------------
// Test doubles, typed against the real interfaces
// ---------------------------------------------------------------------------

/** Error shape produced by Nodemailer for SMTP and socket failures. */
interface FakeSmtpError extends Error {
  code?: string;
  responseCode?: number;
  response?: string;
}

/** Builds an error carrying the given Nodemailer fields. */
function smtpError(fields: { code?: string; responseCode?: number; response?: string }): FakeSmtpError {
  return Object.assign(new Error(fields.response ?? fields.code ?? 'smtp error'), fields);
}

/**
 * Fake transport: records every message passed to `sendMail` and answers
 * each call from a queue of outcomes (an error to reject with, or success).
 */
class FakeTransport implements MailTransport {
  readonly sent: SendMailOptions[] = [];
  verifyCalls = 0;

  constructor(private readonly outcomes: (FakeSmtpError | 'ok')[] = []) {}

  async sendMail(options: SendMailOptions): Promise<MailTransportSendInfo> {
    this.sent.push(options);
    const outcome = this.outcomes.shift() ?? 'ok';
    if (outcome !== 'ok') {
      throw outcome;
    }
    return { messageId: `<message-${this.sent.length}@test>` };
  }

  async verify(): Promise<true> {
    this.verifyCalls += 1;
    return true;
  }

  close(): void {}
}

/** Fake clock: a settable time and a sleep that records its delay. */
class FakeClock implements MailClock {
  readonly sleeps: number[] = [];

  constructor(private time = 0) {}

  now(): number {
    return this.time;
  }

  async sleep(ms: number): Promise<void> {
    this.sleeps.push(ms);
    this.time += ms;
  }
}

/** Creates a mailer wired to the given fakes. */
function createMailer(transport: FakeTransport, clock = new FakeClock()): MailerService {
  return new MailerService({ transportFactory: () => transport, clock });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('MailerService with an injected transport', () => {
  it('passes from, to, subject and attachments to the transport', async () => {
    const transport = new FakeTransport();
    const mailer = createMailer(transport);
    const attachment = { filename: 'plan.svg', content: Buffer.from('<svg/>'), contentType: 'image/svg+xml' };

    const result = await mailer.sendEmail({
      from: '"Sender" <sender@example.test>',
      to: 'team@example.test',
      subject: 'New enquiry',
      text: 'body',
      attachments: [attachment],
    });

    expect(result.success).toBe(true);
    expect(result.attempt).toBe(1);
    expect(result.messageId).toBe('<message-1@test>');
    expect(transport.sent).toHaveLength(1);
    expect(transport.sent[0]).toMatchObject({
      from: '"Sender" <sender@example.test>',
      to: 'team@example.test',
      subject: 'New enquiry',
      attachments: [attachment],
    });
  });

  it('verifies the injected transport, not a real SMTP server, for readiness', async () => {
    const transport = new FakeTransport();
    const mailer = createMailer(transport);

    await expect(mailer.ensureReady()).resolves.toBe(true);
    expect(transport.verifyCalls).toBe(1);
  });

  it('retries ECONNRESET with back-off and stops after 3 attempts', async () => {
    const reset = smtpError({ code: 'ECONNRESET' });
    const transport = new FakeTransport([reset, reset, reset, reset]);
    const clock = new FakeClock();
    const mailer = createMailer(transport, clock);

    const result = await mailer.sendEmail({ to: 'team@example.test', subject: 's', text: 't' });

    expect(result.success).toBe(false);
    expect(result.attempt).toBe(3);
    expect(transport.sent).toHaveLength(3);
    expect(clock.sleeps).toEqual([2000, 4000]);
  });

  it('does not retry a permanent 550 rejection', async () => {
    const transport = new FakeTransport([
      smtpError({ code: 'EENVELOPE', responseCode: 550, response: '550 5.1.1 Mailbox unavailable' }),
    ]);
    const clock = new FakeClock();
    const mailer = createMailer(transport, clock);

    const result = await mailer.sendEmail({ to: 'team@example.test', subject: 's', text: 't' });

    expect(result.success).toBe(false);
    expect(result.attempt).toBe(1);
    expect(transport.sent).toHaveLength(1);
    expect(clock.sleeps).toEqual([]);
  });

  it('does not retry a 535 authentication failure', async () => {
    const transport = new FakeTransport([
      smtpError({ code: 'EAUTH', responseCode: 535, response: '535 5.7.8 Error: authentication failed' }),
    ]);
    const mailer = createMailer(transport);

    const result = await mailer.sendEmail({ to: 'team@example.test', subject: 's', text: 't' });

    expect(result.attempt).toBe(1);
    expect(transport.sent).toHaveLength(1);
  });

  it('does not mark the transport down when only the recipient is rejected', async () => {
    const transport = new FakeTransport([
      Object.assign(
        smtpError({ code: 'EENVELOPE', responseCode: 550, response: '550 5.1.1 Mailbox unavailable' }),
        { command: 'RCPT TO' }
      ),
    ]);
    const mailer = createMailer(transport);
    await mailer.ensureReady();

    const result = await mailer.sendEmail({ to: 'missing@example.test', subject: 's', text: 't' });

    expect(result.success).toBe(false);
    expect(mailer.health.snapshot()).toMatchObject({ state: 'up', consecutiveFailures: 0 });
  });

  it('counts a server-side failure on RCPT TO, such as a relay denial, as a transport failure', async () => {
    const transport = new FakeTransport([
      Object.assign(
        smtpError({ code: 'EENVELOPE', responseCode: 554, response: '554 5.7.1 Relay access denied' }),
        { command: 'RCPT TO' }
      ),
    ]);
    const mailer = createMailer(transport);
    await mailer.ensureReady();

    await mailer.sendEmail({ to: 'team@example.test', subject: 's', text: 't' });

    expect(mailer.health.snapshot()).toMatchObject({ state: 'down', consecutiveFailures: 1 });
  });

  it.each([
    ['a full mailbox', '552 5.2.2 Mailbox full', 552, 'up', 0],
    ['a disabled mailbox', '550 5.2.1 Mailbox disabled', 550, 'up', 0],
    ['a relay denial that quotes an IP address', '554 Relay denied for 5.1.20.4', 554, 'down', 1],
  ])('classifies a RCPT TO failure for %s by its enhanced status code only', async (_label, response, responseCode, state, failures) => {
    const transport = new FakeTransport([
      Object.assign(smtpError({ code: 'EENVELOPE', responseCode, response }), { command: 'RCPT TO' }),
    ]);
    const mailer = createMailer(transport);
    await mailer.ensureReady();

    await mailer.sendEmail({ to: 'team@example.test', subject: 's', text: 't' });

    expect(mailer.health.snapshot()).toMatchObject({ state, consecutiveFailures: failures });
  });

  it('passes the SMTP codes of a failed send to the transport health', async () => {
    const transport = new FakeTransport([
      smtpError({ code: 'EAUTH', responseCode: 535, response: '535 5.7.8 Error: authentication failed' }),
    ]);
    const mailer = createMailer(transport);

    await mailer.sendEmail({ to: 'team@example.test', subject: 's', text: 't' });

    expect(mailer.health.snapshot().lastError).toMatchObject({ code: 'EAUTH', responseCode: 535 });
  });

  it('returns only the EmailResult fields to the caller', async () => {
    const transport = new FakeTransport([smtpError({ code: 'EAUTH', responseCode: 535 })]);
    const mailer = createMailer(transport);

    const result = await mailer.sendEmail({ to: 'team@example.test', subject: 's', text: 't' });

    expect(Object.keys(result).sort()).toEqual(['attempt', 'error', 'success', 'timestamp']);
  });

  it('retries a temporary 451 rejection and succeeds on the next attempt', async () => {
    const transport = new FakeTransport([
      smtpError({ responseCode: 451, response: '451 4.3.0 Temporary local problem' }),
      'ok',
    ]);
    const clock = new FakeClock();
    const mailer = createMailer(transport, clock);

    const result = await mailer.sendEmail({ to: 'team@example.test', subject: 's', text: 't' });

    expect(result.success).toBe(true);
    expect(result.attempt).toBe(2);
    expect(clock.sleeps).toEqual([2000]);
  });
});

// ---------------------------------------------------------------------------
// sendEmailOrThrow (task E05)
// ---------------------------------------------------------------------------

describe('MailerService.sendEmailOrThrow', () => {
  it('resolves the EmailResult when the send succeeds', async () => {
    const mailer = createMailer(new FakeTransport());

    const result = await mailer.sendEmailOrThrow({ to: 'team@example.test', subject: 's', text: 't' });

    expect(result).toMatchObject({ success: true, attempt: 1, messageId: '<message-1@test>' });
  });

  it('throws EmailDeliveryError with the attempt count once the retries run out', async () => {
    const reset = smtpError({ code: 'ECONNRESET' });
    const mailer = createMailer(new FakeTransport([reset, reset, reset]));

    const error = await mailer
      .sendEmailOrThrow({ to: 'team@example.test', subject: 's', text: 't' })
      .then(() => null, (thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(EmailDeliveryError);
    if (!(error instanceof EmailDeliveryError)) return;
    expect(error.attempts).toBe(3);
    expect(error.smtpCode).toBeUndefined();
    expect(error.cause).toBe(reset);
    expect(error.name).toBe('EmailDeliveryError');
  });

  it('carries the SMTP code of a permanent failure and keeps the recipient out of the message', async () => {
    const auth = smtpError({ code: 'EAUTH', responseCode: 535, response: '535 5.7.8 Error: authentication failed' });
    const mailer = createMailer(new FakeTransport([auth]));

    const error = await mailer
      .sendEmailOrThrow({ to: 'person@example.test', subject: 's', text: 't' })
      .then(() => null, (thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(EmailDeliveryError);
    if (!(error instanceof EmailDeliveryError)) return;
    expect(error.attempts).toBe(1);
    expect(error.smtpCode).toBe(535);
    expect(error.message).not.toContain('person@example.test');
  });

  it('leaves sendEmail resolving { success: false } for the same failure', async () => {
    const mailer = createMailer(new FakeTransport([smtpError({ code: 'EAUTH', responseCode: 535 })]));

    await expect(
      mailer.sendEmail({ to: 'team@example.test', subject: 's', text: 't' })
    ).resolves.toMatchObject({ success: false, attempt: 1 });
  });
});

// ---------------------------------------------------------------------------
// Log privacy (owner decision of 2026-12-21, recorded in E05)
// ---------------------------------------------------------------------------

describe('MailerService logging', () => {
  it('logs the recipient domain but never the address or the subject', async () => {
    const infoSpy = vi.spyOn(logger, 'info');
    const warnSpy = vi.spyOn(logger, 'warn');
    const errorSpy = vi.spyOn(logger, 'error');
    const reset = smtpError({ code: 'ECONNRESET' });
    const mailer = createMailer(new FakeTransport([reset, 'ok']));

    await mailer.sendEmail({ to: 'Customer.Name@Example.test', subject: 'Quote for Jane Doe', text: 't' });

    const logged = JSON.stringify([...infoSpy.mock.calls, ...warnSpy.mock.calls, ...errorSpy.mock.calls]);
    expect(logged).not.toContain('Customer.Name');
    expect(logged).not.toContain('Jane Doe');
    expect(logged).toContain('"recipientDomains":["example.test"]');

    infoSpy.mockRestore();
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it('logs every distinct recipient domain of an address list and skips malformed entries', async () => {
    const infoSpy = vi.spyOn(logger, 'info');
    const mailer = createMailer(new FakeTransport());

    await mailer.sendEmail({ to: 'a@X.ie, "B" <b@y.com>, not-an-address, c@x.ie', subject: 's', text: 't' });

    expect(JSON.stringify(infoSpy.mock.calls)).toContain('"recipientDomains":["x.ie","y.com"]');
    infoSpy.mockRestore();
  });

  it('logs the error code of a failed send under a key the log redaction keeps', async () => {
    const errorSpy = vi.spyOn(logger, 'error');
    const mailer = createMailer(new FakeTransport([smtpError({ code: 'EAUTH', responseCode: 535 })]));

    await mailer.sendEmail({ to: 'team@example.test', subject: 's', text: 't' });

    expect(errorSpy.mock.calls.some(([fields]) => JSON.stringify(fields).includes('"errorCode":"EAUTH"'))).toBe(true);
    errorSpy.mockRestore();
  });

  it('redacts an address quoted in the logged verification error', async () => {
    const errorSpy = vi.spyOn(logger, 'error');
    const transport = new FakeTransport();
    transport.verify = async () => {
      throw new Error('535 authentication failed for sender@example.test');
    };
    const mailer = createMailer(transport);

    await mailer.ensureReady();

    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('sender@example.test');
    errorSpy.mockRestore();
  });

  it('redacts an address quoted in the logged SMTP error', async () => {
    const errorSpy = vi.spyOn(logger, 'error');
    const mailer = createMailer(
      new FakeTransport([smtpError({ responseCode: 550, response: '550 5.1.1 <someone@example.test> unknown' })])
    );

    await mailer.sendEmail({ to: 'someone@example.test', subject: 's', text: 't' });

    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('someone@example.test');
    errorSpy.mockRestore();
  });
});
