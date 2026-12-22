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
 * - Channels: `LogAlertChannel` (always on).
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
  type EmailHealthLogger,
} from './log-alert-channel.js';
