/**
 * Configured Email Health Alert Channels
 * =============================================================================
 *
 * PURPOSE:
 * Composition point of the alert destinations used in production. It
 * returns the channels that the current configuration enables, so that
 * `server.ts` builds the monitor without knowing which destinations exist.
 *
 * RESPONSIBILITIES:
 * - Always include `LogAlertChannel`, the destination that needs no
 *   configuration (plan.md, section 4, "Channels").
 * - Include each optional destination only when its configuration is
 *   present.
 *
 * COLLABORATORS:
 * - `server.ts`: passes the result to `EmailHealthMonitor`.
 * - The channel classes of this module.
 *
 * EXTENSION POINTS:
 * - A new destination is registered here, guarded by its own configuration.
 *   The monitor and the existing channels do not change. Email is never
 *   registered as a destination (implementation-script.md, "Decisions
 *   already made", item 1).
 *
 * =============================================================================
 */

import { LogAlertChannel } from './log-alert-channel.js';
import type { EmailHealthAlertChannel } from './email-health.types.js';

/** Returns the alert channels enabled by the current configuration. */
export function createConfiguredAlertChannels(): EmailHealthAlertChannel[] {
  const channels: EmailHealthAlertChannel[] = [new LogAlertChannel()];
  return channels;
}
