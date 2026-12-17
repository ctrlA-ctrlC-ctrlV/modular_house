// Parallel token refresh tests for the admin API client.
//
// The server replaces the refresh cookie on every use and treats a second use
// of the same cookie as theft, which cancels the session. Requests that fail
// with 401 at the same time must therefore share a single refresh call.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  authenticatedFetch,
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from './apiClient.js';

const mockFetch = vi.fn<typeof fetch>();
vi.stubGlobal('fetch', mockFetch);

/**
 * Simulates the API: accepts only the current access token, and issues the next
 * one on refresh. `canRefresh` controls whether the refresh cookie is valid.
 */
function createServer({ canRefresh }: { canRefresh: boolean }) {
  const server = { validToken: 'token-1', refreshCalls: 0 };

  mockFetch.mockImplementation(async (input, init) => {
    if (String(input).endsWith('/admin/auth/refresh')) {
      server.refreshCalls += 1;
      // Keeps the refresh in flight while the other requests receive their 401.
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (!canRefresh) {
        return new Response(null, { status: 401 });
      }
      server.validToken = `token-${server.refreshCalls + 1}`;
      return Response.json({ accessToken: server.validToken, expiresIn: 900 });
    }

    const authorization = new Headers(init?.headers).get('Authorization');
    return new Response(null, {
      status: authorization === `Bearer ${server.validToken}` ? 200 : 401,
    });
  });

  return server;
}

/** Sends the two requests that the analytics page makes together. */
async function loadDashboard(): Promise<number[]> {
  const responses = await Promise.all([
    authenticatedFetch('/admin/analytics/overview'),
    authenticatedFetch('/admin/analytics/realtime'),
  ]);
  return responses.map((response) => response.status);
}

describe('parallel token refresh', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    clearAccessToken();
  });

  it('shares one refresh between simultaneous 401s and retries both requests', async () => {
    const server = createServer({ canRefresh: true });
    setAccessToken('expired');

    expect(await loadDashboard()).toEqual([200, 200]);
    expect(server.refreshCalls).toBe(1);
    expect(getAccessToken()).toBe('token-2');
  });

  it('refreshes again for a later 401', async () => {
    const server = createServer({ canRefresh: true });
    setAccessToken('expired');
    await loadDashboard();

    server.validToken = 'rotated-by-server';

    expect(await loadDashboard()).toEqual([200, 200]);
    expect(server.refreshCalls).toBe(2);
  });

  it('fails every waiting request once when the refresh is rejected', async () => {
    const server = createServer({ canRefresh: false });
    setAccessToken('expired');

    expect(await loadDashboard()).toEqual([401, 401]);
    expect(server.refreshCalls).toBe(1);
    expect(getAccessToken()).toBeNull();
  });

  it('can refresh again after a rejected refresh', async () => {
    createServer({ canRefresh: false });
    await loadDashboard();

    const server = createServer({ canRefresh: true });

    expect(await loadDashboard()).toEqual([200, 200]);
    expect(server.refreshCalls).toBe(1);
  });
});
