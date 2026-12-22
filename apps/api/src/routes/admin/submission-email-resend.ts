/**
 * Admin Submission Email Resend Route
 * =============================================================================
 *
 * PURPOSE:
 * `POST /admin/submissions/:id/resend-email` re-sends the internal quote
 * notification of a submission, for enquiries whose email failed during an
 * outage (email-delivery task E12). The customer is never emailed again.
 *
 * RESPONSIBILITIES:
 * - Require an admin access token (401) and the `submissions:export`
 *   permission (403): the roles that may already download every submission
 *   may also re-send its notification to the team; view-only roles may not.
 * - Validate the id as a UUID (400).
 * - Answer 200 with the new `EmailResultLog` when the email was accepted,
 *   502 with the failed result when the mail server refused it, and 404 for
 *   an unknown submission.
 *
 * COLLABORATORS:
 * - `authenticateJWT`, `requirePermission`, `validateParams` (middleware).
 * - `submissionEmailResendService` (`../../services/submission-email-resend.ts`).
 * - `app.ts`: mounts this router at `/admin/submissions`, after the existing
 *   submissions router, which is unchanged.
 *
 * EXTENSION POINTS:
 * - The service is injected through `createSubmissionEmailResendRouter`.
 *
 * =============================================================================
 */

import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticateJWT } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/error.js';
import { requirePermission } from '../../middleware/requirePermission.js';
import { validateParams } from '../../middleware/validate.js';
import {
  SubmissionNotFoundError,
  submissionEmailResendService,
  type ResendActor,
  type SubmissionEmailResendResult,
} from '../../services/submission-email-resend.js';

/** Path parameters of the route. */
const resendParamsSchema = z.object({ id: z.string().uuid() });

/** The part of the resend service the route uses. */
export interface SubmissionEmailResender {
  /** Re-sends the internal notification; rejects with `SubmissionNotFoundError` for an unknown id. */
  resend(submissionId: string, actor: ResendActor): Promise<SubmissionEmailResendResult>;
}

/**
 * Builds the router.
 *
 * @param resender - Resend service.
 *   @default submissionEmailResendService (the shared, serialised instance)
 */
export function createSubmissionEmailResendRouter(
  resender: SubmissionEmailResender = submissionEmailResendService
): Router {
  const router: Router = Router();

  router.post(
    '/:id/resend-email',
    authenticateJWT,
    requirePermission('submissions', 'export'),
    validateParams(resendParamsSchema),
    asyncHandler(async (req: Request, res: Response) => {
      // `authenticateJWT` has set `req.user`; the check keeps the type exact.
      if (req.user === undefined) {
        res.status(401).json({ error: 'Unauthorized', message: 'Authentication required' });
        return;
      }
      const actor: ResendActor = {
        userId: req.user.userId,
        ipAddress: req.ip ?? 'unknown',
        userAgent: req.headers['user-agent'] ?? null,
      };

      try {
        const result = await resender.resend(String(req.params.id), actor);
        // 502: the API worked, but the mail server did not accept the email.
        res.status(result.internal.status === 'success' ? 200 : 502).json(result);
      } catch (error) {
        if (error instanceof SubmissionNotFoundError) {
          res.status(404).json({ error: 'Not Found', message: 'Submission not found' });
          return;
        }
        throw error;
      }
    })
  );

  return router;
}

export const submissionEmailResendRouter: Router = createSubmissionEmailResendRouter();
