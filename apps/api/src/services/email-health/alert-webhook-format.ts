/**
 * Alert Webhook Format
 * =============================================================================
 *
 * PURPOSE:
 * Names the payload formats that `ALERT_WEBHOOK_FORMAT` may select, in a
 * module with no imports, so that the configuration layer (`config/env.ts`)
 * can validate the variable without depending on a service module.
 *
 * RESPONSIBILITIES:
 * - Define the `AlertWebhookFormat` union and the list of its values.
 * - Provide a type guard for a configured value.
 *
 * COLLABORATORS:
 * - `config/env.ts`: validates `ALERT_WEBHOOK_FORMAT`.
 * - `webhook-payload-formatters.ts`: maps each format to its formatter.
 *
 * EXTENSION POINTS:
 * - A new provider adds its name here and its formatter to
 *   `WEBHOOK_PAYLOAD_FORMATTERS`; the compiler then requires both.
 *
 * CONSTRAINT:
 * This module must stay free of imports. `config/env.ts` imports it while
 * the configuration is being built, so any import that reads `config` would
 * form a cycle at boot.
 *
 * =============================================================================
 */

/** Formats selectable through `ALERT_WEBHOOK_FORMAT`. */
export type AlertWebhookFormat = 'json' | 'ntfy';

/** Every selectable format, for validating configuration. */
export const ALERT_WEBHOOK_FORMATS: readonly AlertWebhookFormat[] = ['json', 'ntfy'];

/** Type guard for a configured format name (an environment variable). */
export function isAlertWebhookFormat(value: string): value is AlertWebhookFormat {
  return ALERT_WEBHOOK_FORMATS.some((format) => format === value);
}
