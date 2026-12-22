/**
 * System Alerts Service
 * =============================================================================
 *
 * PURPOSE:
 * Persists operational conditions that every admin must see, such as an
 * email delivery outage, in the `system_alerts` table (email-delivery task
 * E10). The admin shell reads the active rows and shows them as a banner.
 *
 * RESPONSIBILITIES:
 * - Raise an alert of a given kind, keeping at most one active row per kind:
 *   raising a kind that is already active returns the existing row.
 * - Resolve every active row of a kind, recording when the condition ended.
 * - List the active alerts, newest first, in the shape the admin API serves.
 *
 * COLLABORATORS:
 * - `prisma` (`../lib/prisma.ts`): the default database client.
 * - `SystemAlertChannel` (`./email-health/system-alert-channel.ts`): raises
 *   and resolves the `email-delivery` alert.
 * - `routes/admin/system-alerts.ts`: lists the active alerts.
 *
 * EXTENSION POINTS:
 * - A new kind of condition needs no change here: its producer calls
 *   `raise()` and `resolve()` with its own kind and message.
 * - The database client is injected through the constructor.
 *
 * DATA HANDLING:
 * Rows hold plain-language text and timestamps only. Callers must not pass
 * technical error text, credentials or customer data as the message.
 *
 * =============================================================================
 */

import type { PrismaClient, SystemAlert } from '@prisma/client';
import { prisma } from '../lib/prisma.js';

/** Data needed to raise an alert. */
export interface RaiseSystemAlertInput {
  /** Condition the alert reports, for example `email-delivery`. */
  kind: string;
  /** Plain-language summary shown to admins. */
  message: string;
  /** Last successful email send known when the alert is raised, or null. */
  lastSuccessAt: Date | null;
}

/** Active alert as served by `GET /admin/system-alerts/active`. */
export interface ActiveSystemAlert {
  /** Row identifier. */
  id: string;
  /** Condition the alert reports. */
  kind: string;
  /** Plain-language summary. */
  message: string;
  /** Time the alert was raised, as an ISO 8601 string. */
  raisedAt: string;
  /** Last successful send known when raised, as an ISO 8601 string, or null. */
  lastSuccessAt: string | null;
}

/** The part of the Prisma client the service uses. */
export type SystemAlertsDatabase = Pick<PrismaClient, 'systemAlert' | '$transaction'>;

export class SystemAlertsService {
  /**
   * @param database - Database client.
   *   @default prisma (the application client)
   */
  constructor(private readonly database: SystemAlertsDatabase = prisma) {}

  /**
   * Opens an active alert of the given kind, or returns the one already
   * active, so that a repeated outage report never stacks banners.
   */
  async raise(input: RaiseSystemAlertInput): Promise<SystemAlert> {
    // The lookup and the insert run in one transaction, but at PostgreSQL's
    // default READ COMMITTED level two concurrent raises of the same kind can
    // both miss the lookup and both insert. The one-active-row rule therefore
    // rests on the caller: the email health monitor raises `down` at most once
    // per cooldown, and `SystemAlertChannel` applies its writes one at a time,
    // so concurrent raises of one kind do not occur. `resolve` closes every active row of a kind,
    // so a duplicate would still be cleared on recovery.
    return this.database.$transaction(async (tx) => {
      const existing = await tx.systemAlert.findFirst({
        where: { kind: input.kind, state: 'active' },
        orderBy: { raisedAt: 'desc' },
      });
      if (existing !== null) {
        return existing;
      }
      return tx.systemAlert.create({
        data: {
          kind: input.kind,
          message: input.message,
          lastSuccessAt: input.lastSuccessAt,
        },
      });
    });
  }

  /**
   * Resolves every active alert of the given kind.
   *
   * @returns The number of rows resolved (zero when none was active).
   */
  async resolve(kind: string, resolvedAt: Date): Promise<number> {
    const result = await this.database.systemAlert.updateMany({
      where: { kind, state: 'active' },
      data: { state: 'resolved', resolvedAt },
    });
    return result.count;
  }

  /** Lists the active alerts, newest first. */
  async listActive(): Promise<ActiveSystemAlert[]> {
    const rows = await this.database.systemAlert.findMany({
      where: { state: 'active' },
      orderBy: { raisedAt: 'desc' },
    });
    // Explicit projection: only the fields the banner needs leave the API.
    return rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      message: row.message,
      raisedAt: row.raisedAt.toISOString(),
      lastSuccessAt: row.lastSuccessAt === null ? null : row.lastSuccessAt.toISOString(),
    }));
  }
}

/** Shared instance used by the admin route and the alert channel. */
export const systemAlertsService = new SystemAlertsService();
