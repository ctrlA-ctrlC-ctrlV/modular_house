/**
 * Unit tests for the alerting settings of `config/env.ts` (task E09).
 * =============================================================================
 *
 * PURPOSE:
 * Verifies how `ALERT_WEBHOOK_URL` and `ALERT_WEBHOOK_FORMAT` are read and
 * validated, and in particular that a rejected value is never echoed in the
 * error: a webhook URL carries its credential in the path.
 *
 * COVERAGE:
 * - An empty URL disables the webhook (`webhookUrl` is undefined).
 * - An `ftp:` URL and a value that is not a URL are rejected without the
 *   value in the message.
 * - The format is trimmed and case-insensitive, and an unknown format is
 *   rejected without the value in the message.
 *
 * ISOLATION:
 * Each case stubs the variables, resets the module registry and imports the
 * configuration afresh. No database or network is used.
 *
 * =============================================================================
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import type { config as Config } from '../env.js';

/** Imports a fresh copy of the configuration with the current variables. */
async function loadAlertsConfig(): Promise<(typeof Config)['alerts']> {
  vi.resetModules();
  const module = await import('../env.js');
  return module.config.alerts;
}

/** Expects loading to fail with `message`, and never with `secret` in it. */
async function expectRejected(message: string, secret: string): Promise<void> {
  const failure = loadAlertsConfig();
  await expect(failure).rejects.toThrow(message);
  await failure.catch((error: unknown) => {
    expect(String(error)).not.toContain(secret);
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('config.alerts', () => {
  it('leaves the webhook disabled when ALERT_WEBHOOK_URL is empty', async () => {
    vi.stubEnv('ALERT_WEBHOOK_URL', '');

    expect((await loadAlertsConfig()).webhookUrl).toBeUndefined();
  });

  it('accepts an https URL', async () => {
    vi.stubEnv('ALERT_WEBHOOK_URL', 'https://ntfy.sh/topic-secret-123');

    expect((await loadAlertsConfig()).webhookUrl).toBe('https://ntfy.sh/topic-secret-123');
  });

  it('rejects a non-http URL without echoing it', async () => {
    vi.stubEnv('ALERT_WEBHOOK_URL', 'ftp://files.example.test/topic-secret-123');

    await expectRejected('ALERT_WEBHOOK_URL must be an http or https URL', 'topic-secret-123');
  });

  it('rejects a value that is not a URL without echoing it', async () => {
    vi.stubEnv('ALERT_WEBHOOK_URL', 'topic-secret-123');

    await expectRejected('ALERT_WEBHOOK_URL must be an absolute URL', 'topic-secret-123');
  });

  it('normalises the format and defaults it to json', async () => {
    vi.stubEnv('ALERT_WEBHOOK_FORMAT', ' NTFY ');
    expect((await loadAlertsConfig()).webhookFormat).toBe('ntfy');

    vi.stubEnv('ALERT_WEBHOOK_FORMAT', '');
    expect((await loadAlertsConfig()).webhookFormat).toBe('json');
  });

  it('rejects an unknown format without echoing it', async () => {
    vi.stubEnv('ALERT_WEBHOOK_FORMAT', 'pager-secret');

    await expectRejected('ALERT_WEBHOOK_FORMAT must be one of: json, ntfy', 'pager-secret');
  });
});
