/**
 * Unit tests for LogAlertChannel (task E07).
 * =============================================================================
 *
 * PURPOSE:
 * Verifies that each email health event becomes exactly one structured log
 * entry that log search can find (`alert: 'email-health'`), at the level that
 * matches its severity, and that the entry carries no secret, recipient
 * address or message body.
 *
 * COVERAGE:
 * - `degraded` and `down` are logged with `error`; `recovered` with `info`.
 * - The entry carries the event type, timestamps, the failure count and the
 *   error codes only.
 * - A recipient address or message body cannot reach the entry, because the
 *   event model has no field that could hold one.
 *
 * ISOLATION:
 * The logger is a typed recording double injected through the constructor,
 * so no log output is produced and no module mocking is needed.
 *
 * =============================================================================
 */

import { describe, it, expect } from 'vitest';
import {
  LogAlertChannel,
  type EmailHealthEvent,
  type EmailHealthEventType,
  type EmailHealthLogger,
} from '../index.js';

// ---------------------------------------------------------------------------
// Test doubles, typed against the real interfaces
// ---------------------------------------------------------------------------

/** One call recorded by `RecordingLogger`. */
interface RecordedLogEntry {
  level: 'info' | 'error';
  fields: Record<string, unknown>;
  message: string;
}

/** Logger double that records every call in order. */
class RecordingLogger implements EmailHealthLogger {
  readonly entries: RecordedLogEntry[] = [];

  info(fields: Record<string, unknown>, message: string): void {
    this.entries.push({ level: 'info', fields, message });
  }

  error(fields: Record<string, unknown>, message: string): void {
    this.entries.push({ level: 'error', fields, message });
  }
}

/** Builds an event of the given type with representative values. */
function makeEvent(type: EmailHealthEventType): EmailHealthEvent {
  return {
    type,
    occurredAt: new Date('2026-12-22T10:00:00.000Z'),
    consecutiveFailures: type === 'recovered' ? 0 : 3,
    lastError: type === 'recovered' ? null : { code: 'EAUTH', responseCode: 535 },
    lastSuccessAt: new Date('2026-12-22T09:00:00.000Z'),
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('LogAlertChannel', () => {
  it('is named "log"', () => {
    expect(new LogAlertChannel(new RecordingLogger()).name).toBe('log');
  });

  it.each<[EmailHealthEventType, 'info' | 'error']>([
    ['degraded', 'error'],
    ['down', 'error'],
    ['recovered', 'info'],
  ])('logs a %s event once at level %s', async (type, level) => {
    const log = new RecordingLogger();
    await new LogAlertChannel(log).notify(makeEvent(type));

    expect(log.entries).toHaveLength(1);
    expect(log.entries[0]?.level).toBe(level);
  });

  it('writes the event fields in a structured, searchable entry', async () => {
    const log = new RecordingLogger();
    await new LogAlertChannel(log).notify(makeEvent('down'));

    const entry = log.entries[0];
    expect(entry?.fields).toEqual({
      alert: 'email-health',
      event: 'down',
      occurredAt: '2026-12-22T10:00:00.000Z',
      consecutiveFailures: 3,
      lastSuccessAt: '2026-12-22T09:00:00.000Z',
      lastError: { code: 'EAUTH', responseCode: 535 },
    });
    expect(entry?.message).toBe(
      'Email delivery is down: 3 consecutive failures (last error EAUTH, SMTP 535).'
    );
  });

  it('logs null timestamps and errors as null', async () => {
    const log = new RecordingLogger();
    await new LogAlertChannel(log).notify({
      ...makeEvent('degraded'),
      lastSuccessAt: null,
      lastError: null,
    });

    expect(log.entries[0]?.fields).toMatchObject({ lastSuccessAt: null, lastError: null });
  });

  it('uses the singular for one failure and omits codes that are not known', async () => {
    const log = new RecordingLogger();
    await new LogAlertChannel(log).notify({
      ...makeEvent('degraded'),
      consecutiveFailures: 1,
      lastError: { code: 'ECONNREFUSED' },
    });

    expect(log.entries[0]?.message).toBe(
      'Email delivery is degraded: 1 consecutive failure (last error ECONNREFUSED).'
    );
  });

  it('logs the recovery with an informational message', async () => {
    const log = new RecordingLogger();
    await new LogAlertChannel(log).notify(makeEvent('recovered'));

    expect(log.entries[0]?.message).toBe('Email delivery has recovered.');
  });

  it('never logs a recipient address, a message body or a credential', async () => {
    const log = new RecordingLogger();
    const channel = new LogAlertChannel(log);
    for (const type of ['degraded', 'down', 'recovered'] as const) {
      await channel.notify(makeEvent(type));
    }

    const serialised = JSON.stringify(log.entries);
    // No address of any kind, and no field that could carry content.
    expect(serialised).not.toMatch(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i);
    for (const forbidden of ['"to"', '"subject"', '"text"', '"html"', '"body"', '"pass"', '"user"']) {
      expect(serialised).not.toContain(forbidden);
    }
  });
});
