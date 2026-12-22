/**
 * Unit tests for the health-check settings of `config/env.ts` (task E11).
 * =============================================================================
 *
 * PURPOSE:
 * Verifies how `HEALTH_CHECK_TOKEN` is read: an empty value disables the
 * token, a short one is rejected without being echoed, and a long one is
 * accepted with surrounding whitespace removed.
 *
 * ISOLATION:
 * Each case stubs the variable, resets the module registry and imports the
 * configuration afresh. No database or network is used.
 *
 * =============================================================================
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import type { config as Config } from '../env.js';

/** Imports a fresh copy of the configuration with the current variables. */
async function loadHealthConfig(): Promise<(typeof Config)['health']> {
  vi.resetModules();
  const module = await import('../env.js');
  return module.config.health;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('config.health', () => {
  it('leaves the token undefined when HEALTH_CHECK_TOKEN is empty', async () => {
    vi.stubEnv('HEALTH_CHECK_TOKEN', '');

    expect((await loadHealthConfig()).checkToken).toBeUndefined();
  });

  it('accepts a token of 32 characters or more, trimmed', async () => {
    const token = 'a'.repeat(64);
    vi.stubEnv('HEALTH_CHECK_TOKEN', `  ${token} `);

    expect((await loadHealthConfig()).checkToken).toBe(token);
  });

  it('rejects a short token without echoing it', async () => {
    vi.stubEnv('HEALTH_CHECK_TOKEN', 'short-secret');

    const failure = loadHealthConfig();
    await expect(failure).rejects.toThrow('HEALTH_CHECK_TOKEN must be at least 32 characters');
    await failure.catch((error: unknown) => {
      expect(String(error)).not.toContain('short-secret');
    });
  });
});
