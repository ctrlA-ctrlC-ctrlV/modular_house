/**
 * Webhook Alert Channel
 * =============================================================================
 *
 * PURPOSE:
 * Delivers email health events to an external HTTP webhook
 * (`ALERT_WEBHOOK_URL`), so that the team hears about a mail outage on a
 * phone or chat client instead of by email, which is the very thing that is
 * failing (plan.md, section 4; implementation-script.md, "Decisions already
 * made", item 1).
 *
 * RESPONSIBILITIES:
 * - Send one `POST` per event through Node's built-in `fetch`, bounded by
 *   `AbortSignal.timeout` (5 seconds by default), so a slow endpoint cannot
 *   hold an alert delivery open (Decision 3: no new dependency).
 * - Shape the request with an injected `WebhookPayloadFormatter`.
 * - Reject on a transport failure, a timeout or a non-2xx response. The
 *   monitor logs the rejection and keeps delivering to the other channels.
 * - Keep the URL out of every error message: for ntfy and Slack the URL is
 *   itself the credential.
 *
 * COLLABORATORS:
 * - `EmailHealthMonitor`: calls `notify()`.
 * - `webhook-payload-formatters.ts`: request shapes per provider.
 * - `configured-channels.ts`: registers this channel when a URL is set.
 *
 * EXTENSION POINTS:
 * - `formatter`: a new provider is a new formatter, not a change here.
 * - `fetch` and `timeoutMs` are injectable for tests and other runtimes.
 *
 * =============================================================================
 */

import type { EmailHealthAlertChannel, EmailHealthEvent } from './email-health.types.js';
import {
  JsonWebhookPayloadFormatter,
  type WebhookPayloadFormatter,
} from './webhook-payload-formatters.js';

/** Upper bound of one webhook request, in milliseconds. */
export const WEBHOOK_TIMEOUT_MS = 5000;

/**
 * Request options accepted by the global `fetch`, derived from its signature
 * so that no DOM library type has to be named.
 */
export type WebhookRequestInit = NonNullable<Parameters<typeof fetch>[1]>;

/**
 * The part of the `fetch` contract the channel uses. The global `fetch`
 * satisfies it.
 */
export type WebhookFetch = (url: string, init: WebhookRequestInit) => Promise<Response>;

/** Collaborators and settings of `WebhookAlertChannel`. */
export interface WebhookAlertChannelOptions {
  /** Endpoint that receives the `POST`. Treated as a secret. */
  url: string;
  /**
   * Shapes the request for the provider.
   * @default new JsonWebhookPayloadFormatter() (Slack-compatible JSON)
   */
  formatter?: WebhookPayloadFormatter;
  /**
   * HTTP client.
   * @default globalThis.fetch
   */
  fetch?: WebhookFetch;
  /**
   * Upper bound of one request, in milliseconds.
   * @default WEBHOOK_TIMEOUT_MS (5000)
   */
  timeoutMs?: number;
}

/** Alert channel that posts each event to an HTTP webhook. */
export class WebhookAlertChannel implements EmailHealthAlertChannel {
  /** Identifier used when the monitor reports a failure of this channel. */
  readonly name = 'webhook';

  private readonly url: string;
  private readonly formatter: WebhookPayloadFormatter;
  private readonly fetchImpl: WebhookFetch;
  private readonly timeoutMs: number;

  /**
   * @param options - Endpoint and optional collaborators; see
   *   `WebhookAlertChannelOptions`.
   */
  constructor(options: WebhookAlertChannelOptions) {
    this.url = options.url;
    this.formatter = options.formatter ?? new JsonWebhookPayloadFormatter();
    // The global is read at construction, so a test stub of `globalThis.fetch`
    // installed beforehand is honoured as well.
    this.fetchImpl = options.fetch ?? ((url, init) => globalThis.fetch(url, init));
    this.timeoutMs = options.timeoutMs ?? WEBHOOK_TIMEOUT_MS;
  }

  /**
   * Posts the event. Resolves on a 2xx response.
   *
   * @throws Error on a transport failure, a timeout or a non-2xx response.
   *   The message names the failure class only, never the URL.
   */
  async notify(event: EmailHealthEvent): Promise<void> {
    const payload = this.formatter.format(event);

    let response: Response;
    try {
      response = await this.fetchImpl(this.url, {
        method: 'POST',
        headers: { ...payload.headers, 'Content-Type': payload.contentType },
        body: payload.body,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      // Network errors from `fetch` can quote the URL in their message or
      // cause; only the error's class name (for example `TimeoutError` or
      // `TypeError`) is passed on.
      const kind = error instanceof Error ? error.name : 'UnknownError';
      throw new Error(`Alert webhook request failed (${kind})`);
    }

    // The response body is not used. Cancelling it releases the connection
    // at once instead of when the body is garbage collected.
    await response.body?.cancel().catch(() => undefined);

    if (!response.ok) {
      throw new Error(`Alert webhook responded with HTTP ${response.status}`);
    }
  }
}
