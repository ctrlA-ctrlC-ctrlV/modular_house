/**
 * Email Health Route
 * =============================================================================
 *
 * PURPOSE:
 * `GET /health/email` reports whether outbound email works, so that an
 * external uptime checker can alert on it independently of the API's own
 * alerting (plan.md, section 4; email-delivery task E11).
 *
 * RESPONSIBILITIES:
 * - Require either the health-check token (`HEALTH_CHECK_TOKEN`, compared in
 *   constant time) or an access token of any admin-panel role (the endpoint
 *   exposes no sensitive data, as with `/admin/system-alerts`); anything
 *   else is 401.
 * - Refresh the state through `probe()`, which verifies at most once per TTL,
 *   so that polling cannot flood the SMTP provider; the wait is bounded so a
 *   hung verification cannot hang the checker.
 * - Answer `{ state, lastSuccessAt, lastVerifiedAt, consecutiveFailures,
 *   lastErrorCode }` with 200 when the state is `up` and 503 otherwise, so a
 *   checker can alert on the status code alone.
 * - Expose an SMTP reply code or an error code only: never the error
 *   message, the host, the account or any credential.
 *
 * COLLABORATORS:
 * - `MailTransportHealth` (`../services/mail-transport-health.ts`): the state.
 * - `authenticateJWT` (`../middleware/auth.ts`): the admin token path.
 * - `app.ts`: mounts the router with the shared mailer's tracker.
 *
 * EXTENSION POINTS:
 * - `EmailHealthRouterOptions`: the health source, the token and the time
 *   limit are injected, so tests and other hosts supply their own.
 * - `GET /health` (`./health.ts`) is a separate router and is unchanged.
 *
 * =============================================================================
 */

import { createHash, timingSafeEqual } from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { authenticateJWT } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';
import type {
  MailTransportFailure,
  MailTransportHealthSnapshot,
  MailTransportState,
} from '../services/mail-transport-health.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Upper bound of the wait for a verification, in milliseconds. */
export const EMAIL_HEALTH_PROBE_TIMEOUT_MS = 10_000;

/**
 * The part of `MailTransportHealth` the route uses. The tracker itself
 * satisfies it.
 */
export interface EmailHealthSource {
  /** Refreshes the state, verifying at most once per TTL. Never rejects. */
  probe(): Promise<MailTransportState>;
  /** Returns the current health. */
  snapshot(): MailTransportHealthSnapshot;
}

/** Collaborators and settings of the router. */
export interface EmailHealthRouterOptions {
  /** Source of the transport health. */
  health: EmailHealthSource;
  /** Accepted health-check bearer token; undefined accepts admin-panel tokens only. */
  token: string | undefined;
  /**
   * Upper bound of the wait for a verification, in milliseconds.
   * @default EMAIL_HEALTH_PROBE_TIMEOUT_MS (10000)
   */
  probeTimeoutMs?: number;
}

/** Body of `GET /health/email`. */
export interface EmailHealthResponse {
  /** Transport state: `unknown`, `up` or `down`. */
  state: MailTransportState;
  /** Time of the last successful send, as an ISO 8601 string, or null. */
  lastSuccessAt: string | null;
  /** Time of the last verification attempt, as an ISO 8601 string, or null. */
  lastVerifiedAt: string | null;
  /** Failed verifications and sends since the last success. */
  consecutiveFailures: number;
  /** SMTP reply code (for example `535`) or error code (for example `ECONNREFUSED`), or null. */
  lastErrorCode: string | null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** SHA-256 digest, so tokens of any length compare in constant time. */
function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

/** Compares two secrets without leaking their content through timing. */
function secretsMatch(candidate: string, expected: string): boolean {
  return timingSafeEqual(digest(candidate), digest(expected));
}

/** Extracts the bearer credential from the `Authorization` header. */
function readBearer(req: Request): string | null {
  const header = req.headers.authorization;
  return header !== undefined && header.startsWith('Bearer ') ? header.slice('Bearer '.length) : null;
}

/** The SMTP reply code when known, otherwise the error code, otherwise null. */
function toErrorCode(failure: MailTransportFailure | null): string | null {
  if (failure === null) {
    return null;
  }
  if (failure.responseCode !== undefined) {
    return String(failure.responseCode);
  }
  return failure.code ?? null;
}

/**
 * Waits for the probe, but no longer than `timeoutMs`. On timeout the
 * verification keeps running in the background and the current snapshot is
 * reported, so a hung SMTP server cannot hang the uptime checker.
 */
async function probeWithin(health: EmailHealthSource, timeoutMs: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
  });
  try {
    await Promise.race([health.probe().then(() => undefined), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

/** Builds the `/health/email` router. */
export function createEmailHealthRouter(options: EmailHealthRouterOptions): Router {
  const probeTimeoutMs = options.probeTimeoutMs ?? EMAIL_HEALTH_PROBE_TIMEOUT_MS;
  const router: Router = Router();

  // Authentication: the health-check token first, then an admin access
  // token through the standard middleware (which answers 401 on failure).
  router.use((req: Request, res: Response, next: NextFunction) => {
    const bearer = readBearer(req);
    if (bearer !== null && options.token !== undefined && secretsMatch(bearer, options.token)) {
      next();
      return;
    }
    authenticateJWT(req, res, next);
  });

  router.get(
    '/',
    asyncHandler(async (_req: Request, res: Response) => {
      await probeWithin(options.health, probeTimeoutMs);
      const snapshot = options.health.snapshot();

      // Explicit projection: codes and timestamps only.
      const body: EmailHealthResponse = {
        state: snapshot.state,
        lastSuccessAt: snapshot.lastSuccessAt === null ? null : snapshot.lastSuccessAt.toISOString(),
        lastVerifiedAt: snapshot.lastVerifiedAt === null ? null : snapshot.lastVerifiedAt.toISOString(),
        consecutiveFailures: snapshot.consecutiveFailures,
        lastErrorCode: toErrorCode(snapshot.lastError),
      };

      // Health must always be read live, never from a cache.
      res.setHeader('Cache-Control', 'no-store');
      res.status(snapshot.state === 'up' ? 200 : 503).json(body);
    })
  );

  return router;
}
