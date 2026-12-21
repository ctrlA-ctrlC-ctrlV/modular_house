/**
 * Email Outage Report
 * =============================================================================
 *
 * PURPOSE:
 * Pure, read-only summary of the internal-notification outcomes recorded in
 * `submissions.email_log`. It dates an email outage, counts outcomes per day
 * and lists the submissions whose team notification failed, so the cause can
 * be diagnosed (plan.md, section "1. Evidence to collect") and the affected
 * customers followed up (task E13).
 *
 * RESPONSIBILITIES:
 * - Validate each stored `email_log` against `emailLogSchema`. A value that
 *   does not match is reported as `invalid` rather than thrown, so one
 *   malformed row cannot hide the rest of the report.
 * - Classify every row by internal status: `success`, `failure`,
 *   `not-sent`, `missing` (null log) or `invalid`.
 * - Group the counts by UTC calendar day and in total.
 * - List the failed submissions in chronological order with their reason,
 *   attempt count and suspected cause, and identify the first failure.
 * - Redact email addresses from failure reasons. SMTP rejections frequently
 *   quote the recipient, and the report must never carry customer addresses.
 *
 * COLLABORATORS:
 * - `apps/api/src/types/submission.ts` (`emailLogSchema`): the stored shape.
 * - `apps/api/scripts/email-outage-report.ts`: the CLI that loads rows with
 *   Prisma and prints this summary. This module performs no I/O itself.
 *
 * EXTENSION POINTS:
 * - Cause attribution is driven by an ordered list of `EmailFailureCauseRule`
 *   objects. New causes are added by passing additional rules through
 *   `EmailOutageReportOptions.causeRules`; the summariser itself does not
 *   change (Open-Closed Principle).
 *
 * =============================================================================
 */

import { emailLogSchema } from '../types/submission.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/**
 * Reason written by `SubmissionsService` when a send is skipped because the
 * cached transport readiness check reported failure. Combined with
 * `attempts: 0` it identifies cause A (boot-time verify never retried).
 */
export const SMTP_NOT_AVAILABLE_REASON = 'SMTP connection not available';

/** Cause label used when no rule matches a failure. */
export const UNCLASSIFIED_CAUSE = 'unclassified';

/** Replacement text for any email address found in a failure reason. */
const REDACTED_ADDRESS = '[redacted]';

/**
 * Matches an email-address-like token. Angle brackets, quotes and whitespace
 * are excluded from both parts so that surrounding SMTP punctuation such as
 * `<user@example.com>` is preserved around the redaction marker.
 */
const EMAIL_ADDRESS_PATTERN = /[^\s<>"'@]+@[^\s<>"'@]+\.[^\s<>"'@]+/g;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * One submission as loaded by the report script. `emailLog` is the raw JSON
 * column, typed `unknown` because it is data from outside the program and is
 * narrowed with `emailLogSchema` before use.
 */
export interface EmailOutageReportRow {
  /** Submission primary key (UUID). */
  id: string;
  /** Submission creation time; determines the reporting day. */
  createdAt: Date;
  /** Raw `submissions.email_log` value; null when no log was written. */
  emailLog: unknown;
}

/** Internal-notification outcome assigned to each row. */
export type InternalEmailOutcome = 'success' | 'failure' | 'not-sent' | 'missing' | 'invalid';

/**
 * Cause labels produced by the default rules: `A` (send skipped by a stale
 * readiness check), `C` (the transport was reached and the provider
 * rejected or failed the send) and `unclassified`.
 */
export type KnownEmailFailureCause = 'A' | 'C' | typeof UNCLASSIFIED_CAUSE;

/**
 * Cause label attached to a failure. Custom rules may introduce further
 * labels; the `string & {}` member keeps the known labels available to
 * editor completion while still accepting any string.
 */
export type EmailFailureCause = KnownEmailFailureCause | (string & {});

/** Outcome counts for one day or for the whole report. */
export interface EmailOutcomeCounts {
  /** Number of rows counted. */
  total: number;
  /** Rows whose internal notification was sent. */
  success: number;
  /** Rows whose internal notification failed. */
  failure: number;
  /** Rows whose internal notification was deliberately not sent. */
  notSent: number;
  /** Rows with a null `email_log`. */
  missing: number;
  /** Rows whose `email_log` does not match `emailLogSchema`. */
  invalid: number;
}

/** Outcome counts for one UTC calendar day. */
export interface DailyEmailOutcomeSummary {
  /** UTC day in `YYYY-MM-DD` form. */
  day: string;
  /** Counts for rows created on that day. */
  counts: EmailOutcomeCounts;
}

/** Facts about a failed internal notification that cause rules inspect. */
export interface EmailFailureFacts {
  /** Failure reason as stored, before redaction; undefined when absent. */
  reason: string | undefined;
  /** Number of transport attempts recorded for the send. */
  attempts: number;
}

/** One failed internal notification as listed in the report. */
export interface FailedSubmissionEntry {
  /** Submission primary key. */
  submissionId: string;
  /** Submission creation time as an ISO 8601 string. */
  createdAt: string;
  /** Failure reason with email addresses redacted; null when absent. */
  reason: string | null;
  /** Number of transport attempts recorded for the send. */
  attempts: number;
  /** Suspected cause assigned by the first matching rule. */
  cause: EmailFailureCause;
}

/**
 * Ordered rule that attributes a failure to a cause. Rules are evaluated in
 * sequence and the first match wins.
 */
export interface EmailFailureCauseRule {
  /** Cause label assigned when the rule matches. */
  cause: EmailFailureCause;
  /** Returns true when the failure belongs to this cause. */
  matches: (failure: EmailFailureFacts) => boolean;
}

/** Options accepted by `summariseEmailLogs`. */
export interface EmailOutageReportOptions {
  /**
   * Ordered cause rules. Failures that match no rule are labelled
   * `unclassified`.
   * @default DEFAULT_EMAIL_FAILURE_CAUSE_RULES
   */
  causeRules?: readonly EmailFailureCauseRule[];
}

/** Complete outage summary returned by `summariseEmailLogs`. */
export interface EmailOutageReport {
  /** Counts across every row. */
  totals: EmailOutcomeCounts;
  /** Counts per UTC day, ascending. */
  byDay: DailyEmailOutcomeSummary[];
  /** Earliest failed internal notification, or null when there is none. */
  firstFailure: FailedSubmissionEntry | null;
  /** Every failed internal notification, oldest first. */
  failures: FailedSubmissionEntry[];
  /** Number of failures per cause label; only labels that occur appear. */
  causeCounts: Partial<Record<EmailFailureCause, number>>;
  /** Submission ids with a null `email_log`, oldest first. */
  missingSubmissionIds: string[];
  /** Submission ids whose `email_log` failed validation, oldest first. */
  invalidSubmissionIds: string[];
}

// ---------------------------------------------------------------------------
// Default cause rules (plan.md, section "1. Evidence to collect")
// ---------------------------------------------------------------------------

/**
 * Default attribution:
 * - Cause A: the send was skipped (`attempts: 0`) with the stale-readiness
 *   reason written by `SubmissionsService`.
 * - Cause C: at least one transport attempt was made, so the provider
 *   rejected or failed the send (authentication, TLS, timeouts, sender
 *   verification).
 * A failure with `attempts: 0` and any other reason was raised before the
 * transport was reached (for example while building the message) and is
 * left `unclassified` for manual review.
 */
export const DEFAULT_EMAIL_FAILURE_CAUSE_RULES: readonly EmailFailureCauseRule[] = [
  {
    cause: 'A',
    matches: (failure) => failure.attempts === 0 && failure.reason === SMTP_NOT_AVAILABLE_REASON,
  },
  {
    cause: 'C',
    matches: (failure) => failure.attempts > 0,
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Returns a zeroed counter set. */
function emptyCounts(): EmailOutcomeCounts {
  return { total: 0, success: 0, failure: 0, notSent: 0, missing: 0, invalid: 0 };
}

/** Increments the counter that corresponds to the given outcome. */
function incrementCounts(counts: EmailOutcomeCounts, outcome: InternalEmailOutcome): void {
  counts.total += 1;
  switch (outcome) {
    case 'success':
      counts.success += 1;
      break;
    case 'failure':
      counts.failure += 1;
      break;
    case 'not-sent':
      counts.notSent += 1;
      break;
    case 'missing':
      counts.missing += 1;
      break;
    case 'invalid':
      counts.invalid += 1;
      break;
  }
}

/** Replaces every email address in the text with a redaction marker. */
function redactEmailAddresses(text: string): string {
  return text.replace(EMAIL_ADDRESS_PATTERN, REDACTED_ADDRESS);
}

/** Returns the cause of the first matching rule, or `unclassified`. */
function attributeCause(
  failure: EmailFailureFacts,
  rules: readonly EmailFailureCauseRule[]
): EmailFailureCause {
  const rule = rules.find((candidate) => candidate.matches(failure));
  return rule ? rule.cause : UNCLASSIFIED_CAUSE;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Summarises the internal-notification outcomes of the given submissions.
 *
 * The function is pure: it neither reads nor writes any external resource,
 * never throws on malformed stored data and does not mutate its input.
 * Rows are processed in chronological order regardless of input order so
 * that the failure lists and the first failure are deterministic.
 *
 * @param rows - Submissions to summarise, in any order.
 * @param options - Optional cause rules; see `EmailOutageReportOptions`.
 * @returns The outage summary.
 */
export function summariseEmailLogs(
  rows: readonly EmailOutageReportRow[],
  options: EmailOutageReportOptions = {}
): EmailOutageReport {
  const causeRules = options.causeRules ?? DEFAULT_EMAIL_FAILURE_CAUSE_RULES;

  const totals = emptyCounts();
  const dailyCounts = new Map<string, EmailOutcomeCounts>();
  const failures: FailedSubmissionEntry[] = [];
  const causeCounts: Partial<Record<EmailFailureCause, number>> = {};
  const missingSubmissionIds: string[] = [];
  const invalidSubmissionIds: string[] = [];

  // Sort a copy by creation time (ties broken by id) so every derived list
  // is chronological and stable without mutating the caller's array.
  const ordered = [...rows].sort(
    (left, right) =>
      left.createdAt.getTime() - right.createdAt.getTime() || left.id.localeCompare(right.id)
  );

  for (const row of ordered) {
    let outcome: InternalEmailOutcome;

    if (row.emailLog === null || row.emailLog === undefined) {
      // No log was written: the background processing failed before it
      // could record an outcome.
      outcome = 'missing';
      missingSubmissionIds.push(row.id);
    } else {
      // Narrow the external JSON value. A mismatch is counted, not thrown.
      const parsed = emailLogSchema.safeParse(row.emailLog);

      if (!parsed.success) {
        outcome = 'invalid';
        invalidSubmissionIds.push(row.id);
      } else {
        const internal = parsed.data.internal;
        outcome = internal.status;

        if (internal.status === 'failure') {
          // Attribution sees the reason as stored; only the reported copy
          // is redacted, so rules can match exact provider messages.
          const facts: EmailFailureFacts = { reason: internal.reason, attempts: internal.attempts };
          const cause = attributeCause(facts, causeRules);

          failures.push({
            submissionId: row.id,
            createdAt: row.createdAt.toISOString(),
            reason: internal.reason === undefined ? null : redactEmailAddresses(internal.reason),
            attempts: internal.attempts,
            cause,
          });
          causeCounts[cause] = (causeCounts[cause] ?? 0) + 1;
        }
      }
    }

    // Accumulate the outcome into the grand total and its UTC day bucket.
    const day = row.createdAt.toISOString().slice(0, 10);
    const dayCounts = dailyCounts.get(day) ?? emptyCounts();
    incrementCounts(dayCounts, outcome);
    dailyCounts.set(day, dayCounts);
    incrementCounts(totals, outcome);
  }

  // Map iteration follows insertion order, which is already chronological.
  const byDay: DailyEmailOutcomeSummary[] = Array.from(dailyCounts, ([day, counts]) => ({
    day,
    counts,
  }));

  return {
    totals,
    byDay,
    firstFailure: failures[0] ?? null,
    failures,
    causeCounts,
    missingSubmissionIds,
    invalidSubmissionIds,
  };
}

// ---------------------------------------------------------------------------
// CLI support (used by apps/api/scripts/email-outage-report.ts)
// ---------------------------------------------------------------------------

/** Name of the only argument the report script accepts. */
const SINCE_FLAG = '--since';

/**
 * Accepts an ISO 8601 calendar date, optionally followed by a time and an
 * offset. A date-only value is interpreted as midnight UTC by `Date`.
 */
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/;

/** Column headings of the per-day table, in display order. */
const TABLE_HEADINGS = ['day', 'total', 'success', 'failure', 'not-sent', 'missing', 'invalid'];

/** Parsed command-line arguments of the report script. */
export interface EmailOutageReportArgs {
  /** Lower bound (inclusive) on `submissions.created_at`. */
  since: Date;
}

/**
 * Parses the report script's arguments (`--since <ISO date>` or
 * `--since=<ISO date>`). Unknown arguments are rejected so that a mistyped
 * flag cannot be silently ignored.
 *
 * @param argv - Arguments after the script path (`process.argv.slice(2)`).
 * @returns The parsed arguments.
 * @throws Error with a usage message when the arguments are invalid.
 */
export function parseEmailOutageReportArgs(argv: readonly string[]): EmailOutageReportArgs {
  let sinceValue: string | undefined;

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];

    if (argument === SINCE_FLAG) {
      // Separate-value form: the next argument is the date.
      sinceValue = argv[index + 1];
      index += 1;
    } else if (argument.startsWith(`${SINCE_FLAG}=`)) {
      // Inline form: the date follows the equals sign.
      sinceValue = argument.slice(SINCE_FLAG.length + 1);
    } else {
      throw new Error(`Unknown argument "${argument}". Usage: ${SINCE_FLAG} <ISO date>`);
    }
  }

  if (sinceValue === undefined || sinceValue === '') {
    throw new Error(`Missing ${SINCE_FLAG} <ISO date>, for example ${SINCE_FLAG} 2026-11-01`);
  }

  // Both the shape and the calendar value are checked. The pattern rejects
  // free text and the NaN check rejects out-of-range fields such as month 13.
  // `Date` rolls a non-existent day over (2026-02-30 becomes 2026-03-02), so
  // the calendar part is also rebuilt from UTC fields and compared with the
  // input to reject such days.
  // The checks short-circuit in order, so `toISOString` (which throws on an
  // invalid date) only runs on a well-formed, parseable calendar part.
  const since = new Date(sinceValue);
  const calendarPart = sinceValue.slice(0, 10);
  const calendarDate = new Date(`${calendarPart}T00:00:00Z`);
  const isValid =
    ISO_DATE_PATTERN.test(sinceValue) &&
    !Number.isNaN(since.getTime()) &&
    !Number.isNaN(calendarDate.getTime()) &&
    calendarDate.toISOString().slice(0, 10) === calendarPart;
  if (!isValid) {
    throw new Error(`${SINCE_FLAG} must be an ISO 8601 date, received "${sinceValue}"`);
  }

  return { since };
}

/** Renders a row of cells as left-aligned, fixed-width columns. */
function formatColumns(cells: readonly (string | number)[], widths: readonly number[]): string {
  return cells
    .map((cell, index) => String(cell).padEnd(widths[index]))
    .join('  ')
    .trimEnd();
}

/** Converts a counter set into table cells, preceded by the row label. */
function countCells(label: string, counts: EmailOutcomeCounts): (string | number)[] {
  return [
    label,
    counts.total,
    counts.success,
    counts.failure,
    counts.notSent,
    counts.missing,
    counts.invalid,
  ];
}

/**
 * Renders the report as plain text for a terminal: a per-day count table
 * with a total line, the first failure, the cause counts and one line per
 * failed submission. Reasons are already redacted by `summariseEmailLogs`.
 *
 * @param report - Summary produced by `summariseEmailLogs`.
 * @returns Multi-line text without a trailing newline.
 */
export function formatEmailOutageReportTable(report: EmailOutageReport): string {
  // Build every table row first so column widths fit the widest cell.
  const rows: (string | number)[][] = [
    TABLE_HEADINGS,
    ...report.byDay.map((entry) => countCells(entry.day, entry.counts)),
    countCells('total', report.totals),
  ];
  const widths = TABLE_HEADINGS.map((_, column) =>
    Math.max(...rows.map((row) => String(row[column]).length))
  );

  const lines = rows.map((row) => formatColumns(row, widths));

  // Summary of the outage start and the attributed causes.
  lines.push('');
  lines.push(
    report.firstFailure
      ? `First failure: ${report.firstFailure.createdAt} (${report.firstFailure.submissionId})`
      : 'First failure: none'
  );

  const causeSummary = Object.entries(report.causeCounts)
    .map(([cause, count]) => `${cause}=${count}`)
    .join(', ');
  lines.push(`Causes: ${causeSummary || 'none'}`);

  // One line per failed submission, oldest first.
  if (report.failures.length > 0) {
    lines.push('');
    lines.push('Failed submissions:');
    for (const failure of report.failures) {
      lines.push(
        `${failure.submissionId}  ${failure.createdAt}  cause ${failure.cause}  ` +
          `attempts ${failure.attempts}  ${failure.reason ?? '(no reason recorded)'}`
      );
    }
  }

  return lines.join('\n');
}
