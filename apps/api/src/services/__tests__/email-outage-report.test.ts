/**
 * Unit tests for the email outage report (task E01).
 * =============================================================================
 *
 * PURPOSE:
 * Verifies that `summariseEmailLogs` turns raw `submissions` rows into an
 * outage summary without touching the database, SMTP or the network. Every
 * fixture is an in-memory row shaped like the Prisma projection used by the
 * CLI script (`id`, `createdAt`, `emailLog`).
 *
 * COVERAGE:
 * - All-success input yields no failures and no first failure.
 * - A run of "SMTP connection not available" failures with `attempts: 0` is
 *   attributed to cause A (boot-time verify never retried).
 * - A null `email_log` is counted as `missing`.
 * - A value that does not match `emailLogSchema` is counted as `invalid`
 *   instead of throwing.
 * - Supporting behaviour: per-day grouping, cause C attribution, the
 *   unclassified fallback, extensible cause rules and address redaction.
 *
 * =============================================================================
 */

import { describe, it, expect } from 'vitest';
import {
  summariseEmailLogs,
  parseEmailOutageReportArgs,
  formatEmailOutageReportTable,
  DEFAULT_EMAIL_FAILURE_CAUSE_RULES,
  SMTP_NOT_AVAILABLE_REASON,
  type EmailFailureCauseRule,
  type EmailOutageReportRow,
} from '../email-outage-report.js';

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------

/** Builds a row whose internal notification succeeded on the first attempt. */
function successRow(id: string, createdAt: string): EmailOutageReportRow {
  return {
    id,
    createdAt: new Date(createdAt),
    emailLog: {
      internal: { status: 'success', sentAt: createdAt, attempts: 1, messageId: `<${id}@test>` },
      processedAt: createdAt,
    },
  };
}

/** Builds a row whose internal notification failed with the given reason. */
function failureRow(
  id: string,
  createdAt: string,
  reason: string,
  attempts: number
): EmailOutageReportRow {
  return {
    id,
    createdAt: new Date(createdAt),
    emailLog: {
      internal: { status: 'failure', reason, attempts },
      processedAt: createdAt,
    },
  };
}

// ---------------------------------------------------------------------------
// Required cases (tasks.md, E01 "Tests first")
// ---------------------------------------------------------------------------

describe('summariseEmailLogs', () => {
  it('reports no failures when every internal email succeeded', () => {
    const report = summariseEmailLogs([
      successRow('s1', '2026-12-01T09:00:00.000Z'),
      successRow('s2', '2026-12-02T09:00:00.000Z'),
    ]);

    expect(report.totals).toEqual({
      total: 2,
      success: 2,
      failure: 0,
      notSent: 0,
      missing: 0,
      invalid: 0,
    });
    expect(report.firstFailure).toBeNull();
    expect(report.failures).toEqual([]);
    expect(report.missingSubmissionIds).toEqual([]);
    expect(report.invalidSubmissionIds).toEqual([]);
  });

  it('attributes a run of "SMTP connection not available" failures with attempts 0 to cause A', () => {
    const report = summariseEmailLogs([
      successRow('s1', '2026-11-30T09:00:00.000Z'),
      failureRow('f2', '2026-12-02T10:00:00.000Z', SMTP_NOT_AVAILABLE_REASON, 0),
      failureRow('f1', '2026-12-01T10:00:00.000Z', SMTP_NOT_AVAILABLE_REASON, 0),
      failureRow('f3', '2026-12-03T10:00:00.000Z', SMTP_NOT_AVAILABLE_REASON, 0),
    ]);

    expect(report.totals.failure).toBe(3);
    expect(report.failures.map((failure) => failure.submissionId)).toEqual(['f1', 'f2', 'f3']);
    expect(report.failures.every((failure) => failure.cause === 'A')).toBe(true);
    expect(report.failures[0]).toEqual({
      submissionId: 'f1',
      createdAt: '2026-12-01T10:00:00.000Z',
      reason: SMTP_NOT_AVAILABLE_REASON,
      attempts: 0,
      cause: 'A',
    });
    expect(report.firstFailure?.submissionId).toBe('f1');
    expect(report.causeCounts).toEqual({ A: 3 });
  });

  it('counts a null email_log as missing', () => {
    const report = summariseEmailLogs([
      { id: 'm1', createdAt: new Date('2026-12-01T09:00:00.000Z'), emailLog: null },
    ]);

    expect(report.totals.missing).toBe(1);
    expect(report.missingSubmissionIds).toEqual(['m1']);
    expect(report.byDay).toEqual([
      {
        day: '2026-12-01',
        counts: { total: 1, success: 0, failure: 0, notSent: 0, missing: 1, invalid: 0 },
      },
    ]);
  });

  it('counts an email_log that does not match emailLogSchema as invalid instead of throwing', () => {
    const rows: EmailOutageReportRow[] = [
      { id: 'i1', createdAt: new Date('2026-12-01T09:00:00.000Z'), emailLog: { unexpected: true } },
      { id: 'i2', createdAt: new Date('2026-12-01T10:00:00.000Z'), emailLog: 'not-an-object' },
    ];

    expect(() => summariseEmailLogs(rows)).not.toThrow();
    const report = summariseEmailLogs(rows);
    expect(report.totals.invalid).toBe(2);
    expect(report.invalidSubmissionIds).toEqual(['i1', 'i2']);
    expect(report.failures).toEqual([]);
  });

  // -------------------------------------------------------------------------
  // Supporting behaviour
  // -------------------------------------------------------------------------

  it('groups rows by UTC day in ascending order', () => {
    const report = summariseEmailLogs([
      failureRow('f1', '2026-12-02T23:30:00.000Z', SMTP_NOT_AVAILABLE_REASON, 0),
      successRow('s1', '2026-12-01T00:15:00.000Z'),
      { id: 'n1', createdAt: new Date('2026-12-02T01:00:00.000Z'), emailLog: null },
    ]);

    expect(report.byDay.map((entry) => entry.day)).toEqual(['2026-12-01', '2026-12-02']);
    expect(report.byDay[1].counts).toEqual({
      total: 2,
      success: 0,
      failure: 1,
      notSent: 0,
      missing: 1,
      invalid: 0,
    });
  });

  it('attributes a failure that reached the transport to cause C and one that did not to unclassified', () => {
    const report = summariseEmailLogs([
      failureRow('c1', '2026-12-01T09:00:00.000Z', '535 Authentication failed', 3),
      failureRow('u1', '2026-12-01T10:00:00.000Z', 'Template render error', 0),
    ]);

    expect(report.failures.map((failure) => [failure.submissionId, failure.cause])).toEqual([
      ['c1', 'C'],
      ['u1', 'unclassified'],
    ]);
    expect(report.causeCounts).toEqual({ C: 1, unclassified: 1 });
  });

  it('counts a not-sent internal status separately from failures', () => {
    const report = summariseEmailLogs([
      {
        id: 'n1',
        createdAt: new Date('2026-12-01T09:00:00.000Z'),
        emailLog: {
          internal: { status: 'not-sent', attempts: 0 },
          processedAt: '2026-12-01T09:00:00.000Z',
        },
      },
    ]);

    expect(report.totals.notSent).toBe(1);
    expect(report.failures).toEqual([]);
  });

  it('applies caller-supplied cause rules ahead of the fallback without changing the defaults', () => {
    const timeoutRule: EmailFailureCauseRule = {
      cause: 'timeout',
      matches: (failure) => failure.reason?.includes('ETIMEDOUT') ?? false,
    };

    const report = summariseEmailLogs(
      [failureRow('t1', '2026-12-01T09:00:00.000Z', 'connect ETIMEDOUT', 3)],
      { causeRules: [timeoutRule, ...DEFAULT_EMAIL_FAILURE_CAUSE_RULES] }
    );

    expect(report.failures[0].cause).toBe('timeout');
  });

  it('redacts email addresses from failure reasons', () => {
    const report = summariseEmailLogs([
      failureRow(
        'r1',
        '2026-12-01T09:00:00.000Z',
        '550 5.1.1 <someone@example.com>: Recipient address rejected',
        1
      ),
    ]);

    expect(report.failures[0].reason).toBe('550 5.1.1 <[redacted]>: Recipient address rejected');
    expect(JSON.stringify(report)).not.toContain('someone@example.com');
  });
});

// ---------------------------------------------------------------------------
// CLI support: argument parsing and table rendering
// ---------------------------------------------------------------------------

describe('parseEmailOutageReportArgs', () => {
  it('parses --since with a separate value', () => {
    expect(parseEmailOutageReportArgs(['--since', '2026-11-01'])).toEqual({
      since: new Date('2026-11-01T00:00:00.000Z'),
    });
  });

  it('parses --since=<value>', () => {
    expect(parseEmailOutageReportArgs(['--since=2026-11-01T12:00:00Z'])).toEqual({
      since: new Date('2026-11-01T12:00:00.000Z'),
    });
  });

  it('rejects a missing or unparseable --since value', () => {
    expect(() => parseEmailOutageReportArgs([])).toThrow(/--since/);
    expect(() => parseEmailOutageReportArgs(['--since'])).toThrow(/--since/);
    expect(() => parseEmailOutageReportArgs(['--since', 'yesterday'])).toThrow(/ISO/);
  });

  it('rejects a calendar date that does not exist instead of rolling it over', () => {
    expect(() => parseEmailOutageReportArgs(['--since', '2026-02-30'])).toThrow(/ISO/);
    expect(() => parseEmailOutageReportArgs(['--since', '2026-13-01'])).toThrow(/ISO/);
  });

  it('rejects unknown arguments', () => {
    expect(() => parseEmailOutageReportArgs(['--since', '2026-11-01', '--send'])).toThrow(
      /--send/
    );
  });
});

describe('formatEmailOutageReportTable', () => {
  it('renders one line per day, a total line, the first failure and the failure list', () => {
    const report = summariseEmailLogs([
      successRow('s1', '2026-12-01T09:00:00.000Z'),
      failureRow('f1', '2026-12-02T10:00:00.000Z', SMTP_NOT_AVAILABLE_REASON, 0),
    ]);

    const table = formatEmailOutageReportTable(report);
    const lines = table.split('\n');

    expect(lines[0]).toMatch(/^day\s+total\s+success\s+failure\s+not-sent\s+missing\s+invalid$/);
    expect(table).toMatch(/2026-12-01\s+1\s+1\s+0\s+0\s+0\s+0/);
    expect(table).toMatch(/2026-12-02\s+1\s+0\s+1\s+0\s+0\s+0/);
    expect(table).toMatch(/total\s+2\s+1\s+1\s+0\s+0\s+0/);
    expect(table).toContain('First failure: 2026-12-02T10:00:00.000Z (f1)');
    expect(table).toContain(`f1  2026-12-02T10:00:00.000Z  cause A  attempts 0  ${SMTP_NOT_AVAILABLE_REASON}`);
  });

  it('states that there are no failures when the list is empty', () => {
    const table = formatEmailOutageReportTable(summariseEmailLogs([]));
    expect(table).toContain('First failure: none');
  });
});
