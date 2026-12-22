/**
 * Submissions page
 * =============================================================================
 *
 * PURPOSE:
 * Admin destination for website enquiries. It currently offers one action,
 * "Export CSV", which downloads every stored submission so the team can
 * follow up with customers (email-delivery task E13: enquiries whose team
 * notification was never delivered).
 *
 * RESPONSIBILITIES:
 * - Show the Export CSV action to users holding `submissions:export`, the
 *   permission the API enforces on the export route; explain its absence to
 *   everyone else instead of offering an action that would be refused.
 * - Report progress (busy button) and failure (an `role="alert"` message in
 *   plain language) without exposing technical error text.
 * - State that the file holds personal data and how it should be handled.
 *
 * COLLABORATORS:
 * - `../auth/AuthProvider.tsx`: `useAuth()` supplies the effective permissions.
 * - `../submissions/downloadSubmissionsCsv.ts`: performs the download and
 *   raises `SubmissionsExportError` with a classified reason.
 * - `../ui/card.tsx`, `../ui/button.tsx`: admin design-system primitives.
 *
 * EXTENSION POINTS:
 * - `download` prop: replaces the download strategy (tests inject a double).
 * - Further submission features (a list, filters) are added as new sections
 *   below the export card, leaving the export section unchanged.
 *
 * =============================================================================
 */
import * as React from 'react';
import { cn } from '../lib/cn.js';
import { useAuth } from '../auth/AuthProvider.js';
import { Button } from '../ui/button.js';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/card.js';
import {
  downloadSubmissionsCsv,
  SubmissionsExportError,
  type SubmissionsExportFailureReason,
} from '../submissions/downloadSubmissionsCsv.js';

/** Permission required by `GET /admin/submissions/export.csv`. */
const EXPORT_PERMISSION = 'submissions:export';

/** Shown when the account lacks the export permission, before or after a request. */
const NO_PERMISSION_MESSAGE = 'Your account does not have permission to export submissions.';

/** User-facing copy for each classified failure; no technical detail is shown. */
const FAILURE_MESSAGES: Record<SubmissionsExportFailureReason, string> = {
  unauthorized: 'Your session has expired. Please sign in again, then retry the export.',
  forbidden: NO_PERMISSION_MESSAGE,
  failed: 'The export could not be downloaded. Please try again.',
};

/** Lifecycle of a single export request. */
type ExportStatus = 'idle' | 'pending' | 'error';

/** Props for the Submissions page. */
interface SubmissionsProps {
  /**
   * Performs the CSV download; rejects with `SubmissionsExportError` on failure.
   * @default downloadSubmissionsCsv
   */
  download?: () => Promise<void>;
  /** Additional classes for the page root. */
  className?: string;
}

/** Resolves the message for any rejection, treating unknown errors as a generic failure. */
function messageFor(error: unknown): string {
  if (error instanceof SubmissionsExportError) {
    return FAILURE_MESSAGES[error.reason];
  }
  return FAILURE_MESSAGES.failed;
}

/** Admin Submissions page with the Export CSV action. */
function Submissions({ download = downloadSubmissionsCsv, className }: SubmissionsProps) {
  const { permissions } = useAuth();
  const canExport = permissions.includes(EXPORT_PERMISSION);

  const [status, setStatus] = React.useState<ExportStatus>('idle');
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  /**
   * Runs one export. The button is disabled while pending, so a second click
   * cannot start a parallel download. A previous error is cleared at the start
   * of each attempt so a stale message never sits beside a new request.
   */
  async function handleExport(): Promise<void> {
    setStatus('pending');
    setErrorMessage(null);
    try {
      await download();
      setStatus('idle');
    } catch (error) {
      setErrorMessage(messageFor(error));
      setStatus('error');
    }
  }

  const pending = status === 'pending';

  return (
    // Page padding follows the per-page convention used by Analytics and Settings.
    <div className={cn('flex flex-col gap-4 p-4 md:p-6', className)}>
      {/* Heading block, matching the Analytics page's title and subtitle pattern. */}
      <div className="space-y-1">
        <h1 className="text-3xl tracking-tight">Submissions</h1>
        <p className="text-muted-foreground text-sm">
          Enquiries sent through the website forms.
        </p>
      </div>

      {/* Export section. The card width is capped so the description stays readable on wide screens. */}
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Export all submissions</CardTitle>
          <CardDescription>
            Download every enquiry as a CSV file that opens in Excel, Numbers or Google Sheets.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-start gap-3">
          {canExport ? (
            <>
              <Button onClick={handleExport} disabled={pending} aria-busy={pending}>
                {pending ? 'Preparing CSV…' : 'Export CSV'}
              </Button>
              {/* Personal-data notice, shown beside the action it applies to. */}
              <p className="text-muted-foreground text-sm">
                The file contains customers&apos; personal details. Store it securely, do not
                forward it, and delete it once you have finished with it.
              </p>
              {/* Failure message. `role="alert"` announces it to assistive technology as soon as it appears. */}
              {status === 'error' && errorMessage ? (
                <p role="alert" className="text-destructive text-sm">
                  {errorMessage}
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-muted-foreground text-sm">{NO_PERMISSION_MESSAGE}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export { Submissions };
export type { SubmissionsProps };
