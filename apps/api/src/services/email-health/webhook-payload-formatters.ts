/**
 * Webhook Payload Formatters
 * =============================================================================
 *
 * PURPOSE:
 * Translate an `EmailHealthEvent` into the HTTP request body and headers that
 * a particular webhook provider expects. The webhook channel stays
 * provider-neutral; each provider is one formatter.
 *
 * RESPONSIBILITIES:
 * - `JsonWebhookPayloadFormatter` (format `json`, the default): a JSON body
 *   with a `text` field, which Slack incoming webhooks and most chat
 *   integrations display, plus the structured `event` for programmatic
 *   consumers.
 * - `NtfyWebhookPayloadFormatter` (format `ntfy`): ntfy publishes a raw
 *   request body verbatim as the notification text, so the message is sent
 *   as plain text and the title, priority and tags travel as headers
 *   (https://docs.ntfy.sh/publish/).
 * - Use only the fields of the event, which carry no secret, host,
 *   recipient address or message body.
 *
 * COLLABORATORS:
 * - `WebhookAlertChannel` (`./webhook-alert-channel.ts`): sends the request.
 * - `formatEmailHealthMessage` (`./email-health-message.ts`): shared text.
 * - `config.alerts.webhookFormat` selects an entry of
 *   `WEBHOOK_PAYLOAD_FORMATTERS`.
 *
 * EXTENSION POINTS:
 * - A new provider (for example Pushover or Microsoft Teams) is a new class
 *   implementing `WebhookPayloadFormatter`, added to `AlertWebhookFormat` and
 *   `WEBHOOK_PAYLOAD_FORMATTERS`. The channel does not change.
 *
 * =============================================================================
 */

import { formatEmailHealthMessage } from './email-health-message.js';
import type {
  EmailHealthErrorSummary,
  EmailHealthEvent,
  EmailHealthEventType,
} from './email-health.types.js';

// ---------------------------------------------------------------------------
// Contract
// ---------------------------------------------------------------------------

/** Provider-specific part of a webhook request. */
export interface WebhookRequestPayload {
  /** Value of the `Content-Type` header. */
  contentType: string;
  /** Request body. */
  body: string;
  /** Additional headers required by the provider; may be empty. */
  headers: Readonly<Record<string, string>>;
}

/** Turns an event into a request payload for one provider. */
export interface WebhookPayloadFormatter {
  /** Identifier of the format, matching its `AlertWebhookFormat` key. */
  readonly name: AlertWebhookFormat;
  /** Builds the payload for the event. Must not throw for a valid event. */
  format(event: EmailHealthEvent): WebhookRequestPayload;
}

/** Formats selectable through `ALERT_WEBHOOK_FORMAT`. */
export type AlertWebhookFormat = 'json' | 'ntfy';

/** Every selectable format, for validating configuration. */
export const ALERT_WEBHOOK_FORMATS: readonly AlertWebhookFormat[] = ['json', 'ntfy'];

// ---------------------------------------------------------------------------
// JSON (Slack-compatible)
// ---------------------------------------------------------------------------

/** Structured event in the JSON payload, with timestamps as ISO 8601 strings. */
export interface WebhookEventBody {
  /** Kind of event. */
  type: EmailHealthEventType;
  /** Time at which the event was raised. */
  occurredAt: string;
  /** Failed verifications and sends since the last success. */
  consecutiveFailures: number;
  /** Time of the last successful send, or null. */
  lastSuccessAt: string | null;
  /** Codes of the most recent failure, or null after a success. */
  lastError: EmailHealthErrorSummary | null;
}

/** Body of the JSON payload. */
export interface JsonWebhookBody {
  /** Human-readable summary, displayed by Slack and similar integrations. */
  text: string;
  /** Structured event for programmatic consumers. */
  event: WebhookEventBody;
}

/** JSON payload with a `text` field and the structured event. */
export class JsonWebhookPayloadFormatter implements WebhookPayloadFormatter {
  readonly name = 'json';

  format(event: EmailHealthEvent): WebhookRequestPayload {
    const body: JsonWebhookBody = {
      text: formatEmailHealthMessage(event),
      event: {
        type: event.type,
        occurredAt: event.occurredAt.toISOString(),
        consecutiveFailures: event.consecutiveFailures,
        lastSuccessAt: event.lastSuccessAt === null ? null : event.lastSuccessAt.toISOString(),
        // Copied field by field so that only the codes leave the event.
        lastError:
          event.lastError === null
            ? null
            : { code: event.lastError.code, responseCode: event.lastError.responseCode },
      },
    };
    return { contentType: 'application/json', body: JSON.stringify(body), headers: {} };
  }
}

// ---------------------------------------------------------------------------
// ntfy
// ---------------------------------------------------------------------------

/** ntfy priority names (https://docs.ntfy.sh/publish/#message-priority). */
type NtfyPriority = 'default' | 'high';

/** Priority per event kind: only an outage interrupts the reader. */
const NTFY_PRIORITY_BY_EVENT_TYPE: Readonly<Record<EmailHealthEventType, NtfyPriority>> = {
  degraded: 'default',
  down: 'high',
  recovered: 'default',
};

/** Notification title prefix; header values must be plain ASCII. */
const NTFY_TITLE_PREFIX = 'Modular House: email delivery';

/** Plain-text payload with ntfy's `Title`, `Priority` and `Tags` headers. */
export class NtfyWebhookPayloadFormatter implements WebhookPayloadFormatter {
  readonly name = 'ntfy';

  format(event: EmailHealthEvent): WebhookRequestPayload {
    return {
      contentType: 'text/plain; charset=utf-8',
      body: formatEmailHealthMessage(event),
      headers: {
        Title: `${NTFY_TITLE_PREFIX} ${event.type}`,
        Priority: NTFY_PRIORITY_BY_EVENT_TYPE[event.type],
        // Plain words, shown by ntfy as text tags; they also allow filtering.
        Tags: `email-health,${event.type}`,
      },
    };
  }
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

/** Formatter for each selectable format. */
export const WEBHOOK_PAYLOAD_FORMATTERS: Readonly<Record<AlertWebhookFormat, WebhookPayloadFormatter>> = {
  json: new JsonWebhookPayloadFormatter(),
  ntfy: new NtfyWebhookPayloadFormatter(),
};

/** Type guard for a configured format name (an environment variable). */
export function isAlertWebhookFormat(value: string): value is AlertWebhookFormat {
  return (ALERT_WEBHOOK_FORMATS as readonly string[]).includes(value);
}
