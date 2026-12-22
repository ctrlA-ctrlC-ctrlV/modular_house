/**
 * System Alert Channel
 * =============================================================================
 *
 * PURPOSE:
 * Records an email delivery outage as a persisted system alert, which the
 * admin shell shows as a banner to every signed-in admin until mail works
 * again (plan.md, section 4, "Channels" and "Admin panel").
 *
 * RESPONSIBILITIES:
 * - On `down`, open the `email-delivery` alert, or keep the one already open.
 * - On `recovered`, resolve it, with the event time as `resolvedAt`.
 * - Ignore `degraded`: a single failure is not shown to admins.
 * - Store a fixed, plain-language message and the last successful send time,
 *   never technical error text.
 *
 * COLLABORATORS:
 * - `SystemAlertsService` (`../system-alerts.ts`): persistence.
 * - `EmailHealthMonitor`: calls `notify()`.
 * - `configured-channels.ts`: registers this channel.
 *
 * EXTENSION POINTS:
 * - The store is injected (`SystemAlertStore`), so another persistence (for
 *   example an in-memory store) can be supplied without changing the channel.
 *
 * =============================================================================
 */

import type { SystemAlert } from '@prisma/client';
import { SerialTaskQueue } from '../../lib/serial-task-queue.js';
import { systemAlertsService, type RaiseSystemAlertInput } from '../system-alerts.js';
import type { EmailHealthAlertChannel, EmailHealthEvent } from './email-health.types.js';

/** Kind of the alert that reports an email delivery outage. */
export const EMAIL_DELIVERY_ALERT_KIND = 'email-delivery';

/**
 * Message stored with the alert. The admin banner appends the time of the
 * last successful send.
 */
export const EMAIL_DELIVERY_ALERT_MESSAGE =
  'Email delivery is failing. Quote notifications may not be reaching the team.';

/** Persistence used by the channel. `SystemAlertsService` satisfies it. */
export interface SystemAlertStore {
  /** Opens an alert of the kind, or keeps the one already active. */
  raise(input: RaiseSystemAlertInput): Promise<SystemAlert>;
  /** Resolves the active alerts of the kind. */
  resolve(kind: string, resolvedAt: Date): Promise<number>;
}

/** Alert channel that keeps the admin banner in step with email delivery. */
export class SystemAlertChannel implements EmailHealthAlertChannel {
  /** Identifier used when the monitor reports a failure of this channel. */
  readonly name = 'system-alert';

  /**
   * @param store - Persistence of the alert.
   *   @default systemAlertsService (the `system_alerts` table)
   * @param queue - Orders the store writes.
   *   @default a queue owned by this channel
   */
  constructor(
    private readonly store: SystemAlertStore = systemAlertsService,
    private readonly queue: SerialTaskQueue = new SerialTaskQueue()
  ) {}

  /**
   * Opens or resolves the email delivery alert. Rejects on a database error.
   *
   * The monitor does not wait for one delivery before starting the next, so
   * a `recovered` report can arrive while the `down` write is still running;
   * applied out of order, the alert would stay active after recovery. Writes
   * therefore run one at a time, in the order the reports arrive.
   */
  notify(event: EmailHealthEvent): Promise<void> {
    return this.queue.run(() => this.apply(event));
  }

  /** Applies one report to the store. */
  private async apply(event: EmailHealthEvent): Promise<void> {
    switch (event.type) {
      case 'down':
        await this.store.raise({
          kind: EMAIL_DELIVERY_ALERT_KIND,
          message: EMAIL_DELIVERY_ALERT_MESSAGE,
          lastSuccessAt: event.lastSuccessAt,
        });
        return;
      case 'recovered':
        await this.store.resolve(EMAIL_DELIVERY_ALERT_KIND, event.occurredAt);
        return;
      case 'degraded':
        // A first failure may be a passing glitch; admins are told only once
        // the monitor confirms the outage.
        return;
    }
  }
}
