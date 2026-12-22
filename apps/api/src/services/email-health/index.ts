/**
 * Email Health Alerting
 * =============================================================================
 *
 * PURPOSE:
 * Barrel export of the email health alerting module (plan.md, section 4).
 * Consumers import from this file rather than from the individual modules,
 * so the internal layout can change without touching them.
 *
 * CONTENTS:
 * - Event model and channel contract (`email-health.types.ts`).
 * - Shared message formatting (`email-health-message.ts`).
 * - Channels: `LogAlertChannel` and `SystemAlertChannel` (always on), and
 *   `WebhookAlertChannel` (optional), with its provider-specific payload
 *   formatters.
 * - `EmailHealthMonitor`, which raises events and dispatches them.
 * - `createConfiguredAlertChannels`, the channels enabled by configuration.
 *
 * =============================================================================
 */

export type {
  EmailHealthAlertChannel,
  EmailHealthErrorSummary,
  EmailHealthEvent,
  EmailHealthEventType,
} from './email-health.types.js';
export { formatEmailHealthMessage } from './email-health-message.js';
export {
  EMAIL_HEALTH_ALERT_TAG,
  LogAlertChannel,
  type EmailHealthLogFields,
  type EmailHealthLogger,
} from './log-alert-channel.js';
export {
  EmailHealthMonitor,
  type EmailHealthChannelFailureLogFields,
  type EmailHealthMonitorClock,
  type EmailHealthMonitorOptions,
  type EmailHealthOutcomeSource,
} from './email-health-monitor.js';
export {
  createConfiguredAlertChannels,
  type AlertChannelSettings,
} from './configured-channels.js';
export {
  WEBHOOK_TIMEOUT_MS,
  WebhookAlertChannel,
  type WebhookAlertChannelOptions,
  type WebhookFetch,
  type WebhookRequestInit,
} from './webhook-alert-channel.js';
export {
  ALERT_WEBHOOK_FORMATS,
  isAlertWebhookFormat,
  type AlertWebhookFormat,
} from './alert-webhook-format.js';
export {
  JsonWebhookPayloadFormatter,
  NtfyWebhookPayloadFormatter,
  WEBHOOK_PAYLOAD_FORMATTERS,
  type JsonWebhookBody,
  type WebhookEventBody,
  type WebhookPayloadFormatter,
  type WebhookRequestPayload,
} from './webhook-payload-formatters.js';
export {
  EMAIL_DELIVERY_ALERT_KIND,
  EMAIL_DELIVERY_ALERT_MESSAGE,
  SystemAlertChannel,
  type SystemAlertStore,
} from './system-alert-channel.js';
