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
 *   present: the webhook channel when `ALERT_WEBHOOK_URL` is set.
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

import { config } from '../../config/env.js';
import { LogAlertChannel } from './log-alert-channel.js';
import { WebhookAlertChannel } from './webhook-alert-channel.js';
import { WEBHOOK_PAYLOAD_FORMATTERS, type AlertWebhookFormat } from './webhook-payload-formatters.js';
import type { EmailHealthAlertChannel } from './email-health.types.js';

/** Settings that decide which optional channels are registered. */
export interface AlertChannelSettings {
  /** Webhook endpoint; the webhook channel is registered only when set. */
  webhookUrl: string | undefined;
  /** Payload shape of the webhook provider. */
  webhookFormat: AlertWebhookFormat;
}

/**
 * Returns the alert channels enabled by the configuration.
 *
 * @param settings - Channel settings.
 *   @default config.alerts
 */
export function createConfiguredAlertChannels(
  settings: AlertChannelSettings = config.alerts
): EmailHealthAlertChannel[] {
  // The log channel needs no configuration and is always present.
  const channels: EmailHealthAlertChannel[] = [new LogAlertChannel()];

  // HTTP webhook (Slack, ntfy and similar), when ALERT_WEBHOOK_URL is set.
  if (settings.webhookUrl !== undefined) {
    channels.push(
      new WebhookAlertChannel({
        url: settings.webhookUrl,
        formatter: WEBHOOK_PAYLOAD_FORMATTERS[settings.webhookFormat],
      })
    );
  }

  return channels;
}
