/**
 * Admin System Alerts Routes
 * =============================================================================
 *
 * PURPOSE:
 * Serves the active system alerts, such as an email delivery outage, to the
 * admin shell, which shows them as a banner (email-delivery task E10).
 *
 * RESPONSIBILITIES:
 * - `GET /admin/system-alerts/active`: the active alerts, newest first, as
 *   `{ alerts: ActiveSystemAlert[] }`. Every authenticated admin may read
 *   them, because every admin should know that quote notifications are not
 *   arriving; no further permission is required.
 *
 * COLLABORATORS:
 * - `authenticateJWT` (`../../middleware/auth.ts`): requires a valid admin
 *   access token (401 otherwise).
 * - `systemAlertsService` (`../../services/system-alerts.ts`): the data.
 *
 * EXTENSION POINTS:
 * - New alert kinds appear here without change; the route lists every
 *   active row.
 *
 * =============================================================================
 */

import { Router, type Request, type Response } from 'express';
import { authenticateJWT } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { systemAlertsService, type ActiveSystemAlert } from '../../services/system-alerts.js';

/** Response body of `GET /admin/system-alerts/active`. */
export interface ActiveSystemAlertsResponse {
  /** Active alerts, newest first; empty when nothing needs attention. */
  alerts: ActiveSystemAlert[];
}

const router: Router = Router();

// Every route in this router requires an authenticated admin.
router.use(authenticateJWT);

router.get(
  '/active',
  asyncHandler(async (_req: Request, res: Response) => {
    const body: ActiveSystemAlertsResponse = { alerts: await systemAlertsService.listActive() };
    res.status(200).json(body);
  })
);

export const systemAlertsRouter: Router = router;
