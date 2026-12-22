/**
 * Unit tests for WebhookAlertChannel and its payload formatters (task E09).
 * =============================================================================
 *
 * PURPOSE:
 * Verifies that an email health event is posted to the configured webhook
 * with the built-in `fetch`, in the shape the chosen provider expects, that
 * a failed delivery rejects (the monitor isolates it), and that the request
 * never carries a credential.
 *
 * COVERAGE:
 * - URL, method, headers and body of the default JSON payload (`text` plus a
 *   structured `event`, accepted by Slack incoming webhooks).
 * - The ntfy payload: a plain-text body with `Title`, `Priority` and `Tags`
 *   headers, because ntfy publishes a raw request body verbatim.
 * - A 5 second `AbortSignal.timeout` on every request.
 * - Rejection on a non-2xx response and on a timeout, without the webhook
 *   URL in the error message (the URL is itself a secret).
 * - The SMTP password never appears in the request.
 * - `createConfiguredAlertChannels` registers the webhook only when a URL is
 *   configured.
 *
 * ISOLATION:
 * `fetch` is a typed stub passed through the constructor; no request leaves
 * the process.
 *
 * =============================================================================
 */

import { describe, it, expect, vi } from 'vitest';
import { config } from '../../../config/env.js';
import {
  JsonWebhookPayloadFormatter,
  NtfyWebhookPayloadFormatter,
  WEBHOOK_PAYLOAD_FORMATTERS,
  WebhookAlertChannel,
  createConfiguredAlertChannels,
  type EmailHealthEvent,
  type WebhookFetch,
  type WebhookRequestInit,
} from '../index.js';

// ---------------------------------------------------------------------------
// Fixtures and test doubles
// ---------------------------------------------------------------------------

const WEBHOOK_URL = 'https://hooks.example.test/services/T000/B000/secret-path';

/** Representative `down` event. */
const DOWN_EVENT: EmailHealthEvent = {
  type: 'down',
  occurredAt: new Date('2026-12-22T10:00:00.000Z'),
  consecutiveFailures: 3,
  lastError: { code: 'EAUTH', responseCode: 535 },
  lastSuccessAt: new Date('2026-12-22T09:00:00.000Z'),
};

/** One call captured by the fetch stub. */
interface CapturedRequest {
  url: string;
  init: WebhookRequestInit;
}

/**
 * Builds a `fetch` stub that records each request and answers with the given
 * status, typed against the channel's `WebhookFetch` contract.
 */
function stubFetch(status = 200): { fetch: WebhookFetch; requests: CapturedRequest[] } {
  const requests: CapturedRequest[] = [];
  const fetch: WebhookFetch = async (url, init) => {
    requests.push({ url, init });
    return new Response(null, { status });
  };
  return { fetch, requests };
}

/** Reads a header from a captured request. */
function headerOf(request: CapturedRequest | undefined, name: string): string | null {
  return new Headers(request?.init.headers).get(name);
}

// ---------------------------------------------------------------------------
// WebhookAlertChannel with the default JSON payload
// ---------------------------------------------------------------------------

describe('WebhookAlertChannel', () => {
  it('is named "webhook"', () => {
    expect(new WebhookAlertChannel({ url: WEBHOOK_URL, fetch: stubFetch().fetch }).name).toBe('webhook');
  });

  it('posts the event as JSON with a text field and the structured event', async () => {
    const { fetch, requests } = stubFetch();
    await new WebhookAlertChannel({ url: WEBHOOK_URL, fetch }).notify(DOWN_EVENT);

    expect(requests).toHaveLength(1);
    const request = requests[0];
    expect(request?.url).toBe(WEBHOOK_URL);
    expect(request?.init.method).toBe('POST');
    expect(headerOf(request, 'content-type')).toBe('application/json');
    expect(JSON.parse(String(request?.init.body))).toEqual({
      text: 'Email delivery is down: 3 consecutive failures (last error EAUTH, SMTP 535).',
      event: {
        type: 'down',
        occurredAt: '2026-12-22T10:00:00.000Z',
        consecutiveFailures: 3,
        lastSuccessAt: '2026-12-22T09:00:00.000Z',
        lastError: { code: 'EAUTH', responseCode: 535 },
      },
    });
  });

  it('bounds every request with a 5 second timeout signal', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    const { fetch, requests } = stubFetch();

    await new WebhookAlertChannel({ url: WEBHOOK_URL, fetch }).notify(DOWN_EVENT);

    expect(timeout).toHaveBeenCalledWith(5000);
    expect(requests[0]?.init.signal).toBeInstanceOf(AbortSignal);
    timeout.mockRestore();
  });

  it('rejects on a non-2xx response, without the URL in the error', async () => {
    const { fetch } = stubFetch(500);
    const channel = new WebhookAlertChannel({ url: WEBHOOK_URL, fetch });

    const failure = channel.notify(DOWN_EVENT);

    await expect(failure).rejects.toThrow('Alert webhook responded with HTTP 500');
    await failure.catch((error: unknown) => {
      expect(String(error)).not.toContain('hooks.example.test');
    });
  });

  it('rejects when the request times out, without the URL in the error', async () => {
    const fetch: WebhookFetch = async () => {
      throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    };
    const channel = new WebhookAlertChannel({ url: WEBHOOK_URL, fetch, timeoutMs: 1 });

    const failure = channel.notify(DOWN_EVENT);

    await expect(failure).rejects.toThrow('Alert webhook request failed (TimeoutError)');
    await failure.catch((error: unknown) => {
      expect(String(error)).not.toContain('hooks.example.test');
    });
  });

  it('never sends the SMTP password or user', async () => {
    const previous = { pass: config.mail.pass, user: config.mail.user };
    config.mail.pass = 'smtp-password-value';
    config.mail.user = 'mailer-account';
    try {
      for (const formatter of Object.values(WEBHOOK_PAYLOAD_FORMATTERS)) {
        const { fetch, requests } = stubFetch();
        await new WebhookAlertChannel({ url: WEBHOOK_URL, fetch, formatter }).notify(DOWN_EVENT);

        const sent = JSON.stringify({ body: requests[0]?.init.body, headers: requests[0]?.init.headers });
        expect(sent).not.toContain('smtp-password-value');
        expect(sent).not.toContain('mailer-account');
      }
    } finally {
      config.mail.pass = previous.pass;
      config.mail.user = previous.user;
    }
  });
});

// ---------------------------------------------------------------------------
// Payload formatters
// ---------------------------------------------------------------------------

describe('NtfyWebhookPayloadFormatter', () => {
  it('posts the message as plain text with title, priority and tags headers', async () => {
    const { fetch, requests } = stubFetch();
    const channel = new WebhookAlertChannel({ url: WEBHOOK_URL, fetch, formatter: new NtfyWebhookPayloadFormatter() });

    await channel.notify(DOWN_EVENT);

    const request = requests[0];
    expect(headerOf(request, 'content-type')).toBe('text/plain; charset=utf-8');
    expect(request?.init.body).toBe(
      'Email delivery is down: 3 consecutive failures (last error EAUTH, SMTP 535).'
    );
    expect(headerOf(request, 'title')).toBe('Modular House: email delivery down');
    expect(headerOf(request, 'priority')).toBe('high');
    expect(headerOf(request, 'tags')).toBe('email-health,down');
  });

  it('uses the default priority for degraded and recovered', () => {
    const formatter = new NtfyWebhookPayloadFormatter();

    expect(formatter.format({ ...DOWN_EVENT, type: 'degraded' }).headers['Priority']).toBe('default');
    expect(formatter.format({ ...DOWN_EVENT, type: 'recovered' }).headers['Priority']).toBe('default');
  });
});

describe('WEBHOOK_PAYLOAD_FORMATTERS', () => {
  it('maps each configurable format to its formatter', () => {
    expect(WEBHOOK_PAYLOAD_FORMATTERS.json).toBeInstanceOf(JsonWebhookPayloadFormatter);
    expect(WEBHOOK_PAYLOAD_FORMATTERS.ntfy).toBeInstanceOf(NtfyWebhookPayloadFormatter);
  });
});

// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------

describe('createConfiguredAlertChannels', () => {
  it('registers only the always-on channels when no webhook URL is configured', () => {
    const channels = createConfiguredAlertChannels({ webhookUrl: undefined, webhookFormat: 'json' });

    expect(channels.map((channel) => channel.name)).toEqual(['log', 'system-alert']);
  });

  it('registers the webhook channel when a URL is configured', () => {
    const channels = createConfiguredAlertChannels({ webhookUrl: WEBHOOK_URL, webhookFormat: 'ntfy' });

    expect(channels.map((channel) => channel.name)).toEqual(['log', 'system-alert', 'webhook']);
  });

  it('gives the registered webhook channel the formatter of the configured format', async () => {
    // The registered channel uses the global `fetch`, so the global is stubbed.
    const { fetch, requests } = stubFetch();
    vi.stubGlobal('fetch', fetch);
    try {
      const webhook = createConfiguredAlertChannels({ webhookUrl: WEBHOOK_URL, webhookFormat: 'ntfy' }).find(
        (channel) => channel.name === 'webhook'
      );
      await webhook?.notify(DOWN_EVENT);
    } finally {
      vi.unstubAllGlobals();
    }

    expect(requests).toHaveLength(1);
    expect(headerOf(requests[0], 'content-type')).toBe('text/plain; charset=utf-8');
    expect(headerOf(requests[0], 'title')).toBe('Modular House: email delivery down');
  });
});
