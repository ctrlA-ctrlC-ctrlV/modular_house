#!/usr/bin/env tsx
/**
 * Email Outage Report (CLI)
 * =============================================================================
 *
 * PURPOSE:
 * Read-only diagnostic for the email delivery outage (task E01; plan.md,
 * section "1. Evidence to collect"). Loads the submissions created since a
 * given date and prints a per-day table and a JSON summary of their
 * internal-notification outcomes, the first failure and the failed
 * submission ids with their suspected cause.
 *
 * GUARANTEES:
 * - Reads only. The single database call is a `findMany` projection of
 *   `id`, `createdAt` and `emailLog`; nothing is written.
 * - Sends no email. The mailer module is not imported.
 * - Prints no customer personal data. The submission payload is not loaded,
 *   and email addresses inside failure reasons are redacted by
 *   `summariseEmailLogs`.
 *
 * COLLABORATORS:
 * - `src/services/email-outage-report.ts`: argument parsing, summarising and
 *   table rendering (pure functions, unit tested).
 * - `src/lib/prisma.ts`: the shared Prisma client, connected through
 *   `DATABASE_URL`. This script is its own process, so it disconnects the
 *   client before exiting.
 *
 * USAGE:
 *   cd apps/api
 *   pnpm tsx scripts/email-outage-report.ts --since 2026-11-01
 *
 * Exit codes: 0 on success, 1 on invalid arguments or a database error.
 *
 * =============================================================================
 */

import { prisma } from '../src/lib/prisma.js';
import {
  formatEmailOutageReportTable,
  parseEmailOutageReportArgs,
  summariseEmailLogs,
} from '../src/services/email-outage-report.js';

/**
 * Loads the submissions in the window, summarises them and prints the
 * table followed by the JSON form of the same report.
 */
async function runEmailOutageReport(): Promise<void> {
  const { since } = parseEmailOutageReportArgs(process.argv.slice(2));

  // Projection limited to the columns the report needs; the payload, which
  // holds customer contact details, is deliberately not selected.
  const rows = await prisma.submission.findMany({
    where: { createdAt: { gte: since } },
    select: { id: true, createdAt: true, emailLog: true },
    orderBy: { createdAt: 'asc' },
  });

  const report = summariseEmailLogs(rows);

  console.log(`Email outage report: ${rows.length} submissions since ${since.toISOString()}`);
  console.log('');
  console.log(formatEmailOutageReportTable(report));
  console.log('');
  console.log('JSON:');
  console.log(JSON.stringify({ since: since.toISOString(), ...report }, null, 2));
}

runEmailOutageReport()
  .catch((error: unknown) => {
    // Only the message is printed; a database error object can embed the
    // connection string.
    const message = error instanceof Error ? error.message : String(error);
    console.error(`email-outage-report failed: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
