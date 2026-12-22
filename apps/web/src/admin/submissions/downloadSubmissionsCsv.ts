/**
 * Submissions CSV download
 * =============================================================================
 *
 * PURPOSE:
 * Downloads every stored form submission as a CSV file for an authenticated
 * admin. Backs the "Export CSV" action on the admin Submissions page.
 *
 * RESPONSIBILITIES:
 * - Request `GET /admin/submissions/export.csv` through the admin API client,
 *   which attaches the in-memory bearer token and performs the single silent
 *   refresh on a 401.
 * - Hand the response body to the browser as a file named
 *   `submissions-YYYY-MM-DD.csv`.
 * - Translate a failed request into a typed `SubmissionsExportError` whose
 *   `reason` the UI maps to plain-language copy.
 *
 * COLLABORATORS:
 * - `../auth/apiClient.ts`: `authenticatedFetch`, the default transport.
 * - `apps/api/src/routes/admin/submissions.ts`: the export route, guarded by
 *   the `submissions:export` permission.
 *
 * EXTENSION POINTS:
 * - `SubmissionsCsvDownloadDependencies`: the transport, the file-save step
 *   and the clock are injected, so tests and alternative save strategies
 *   (for example, a native file-save dialog) replace a collaborator without
 *   changing this function.
 *
 * DATA HANDLING:
 * The CSV holds customer personal data. It is passed straight from the
 * response to the browser download and is never logged, cached or stored by
 * the admin app.
 *
 * =============================================================================
 */
import { authenticatedFetch } from '../auth/apiClient.js';

/** Path of the export route, relative to the API base URL. */
export const SUBMISSIONS_CSV_EXPORT_PATH = '/admin/submissions/export.csv';

/** File name prefix; the UTC calendar date and `.csv` extension are appended. */
const SUBMISSIONS_CSV_FILENAME_PREFIX = 'submissions-';

/** MIME type applied to the saved file, independent of the response header. */
const CSV_MIME_TYPE = 'text/csv;charset=utf-8';

/** Classified cause of a failed export, used by the UI to pick its message. */
export type SubmissionsExportFailureReason = 'unauthorized' | 'forbidden' | 'failed';

/**
 * Error raised when the export cannot be downloaded.
 *
 * `status` is the HTTP status of the response, or `0` when no response was
 * received (network failure, aborted request). No response body is carried,
 * so the error never exposes server detail to the UI.
 */
export class SubmissionsExportError extends Error {
  /** HTTP status of the failed response, or 0 when the request did not complete. */
  readonly status: number;
  /** Classified cause of the failure. */
  readonly reason: SubmissionsExportFailureReason;

  constructor(status: number, reason: SubmissionsExportFailureReason) {
    super(`Submissions export failed (${reason}, status ${status})`);
    this.name = 'SubmissionsExportError';
    this.status = status;
    this.reason = reason;
  }
}

/** Collaborators of `downloadSubmissionsCsv`, injectable for tests and alternative save strategies. */
export interface SubmissionsCsvDownloadDependencies {
  /**
   * Performs an authenticated GET against the API and resolves the raw response.
   * @default authenticatedFetch from `../auth/apiClient.ts`
   */
  fetch: (path: string) => Promise<Response>;
  /**
   * Hands the file to the user.
   * @default saveBlobAsFile (temporary object URL and anchor click)
   */
  saveFile: (blob: Blob, filename: string) => void;
  /**
   * Supplies the current time, used for the file name date.
   * @default () => new Date()
   */
  now: () => Date;
}

/**
 * Saves a blob through a temporary object URL and a synthetic anchor click,
 * the standard browser technique for a script-initiated download. The URL is
 * revoked immediately after the click, which releases the blob once the
 * browser has started the download.
 */
export function saveBlobAsFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  // The anchor is attached only for the duration of the click: some browsers
  // ignore clicks on detached anchors.
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/** Production collaborators. */
const DEFAULT_DEPENDENCIES: SubmissionsCsvDownloadDependencies = {
  fetch: (path) => authenticatedFetch(path),
  saveFile: saveBlobAsFile,
  now: () => new Date(),
};

/** Maps a non-2xx HTTP status to the failure reason shown to the user. */
function classifyStatus(status: number): SubmissionsExportFailureReason {
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  return 'failed';
}

/**
 * Downloads all submissions as `submissions-YYYY-MM-DD.csv`.
 *
 * The date is the UTC calendar date, matching the file name the API proposes
 * in its `Content-Disposition` header. That header is not read here because a
 * cross-origin deployment would hide it from scripts unless CORS exposes it.
 *
 * @throws SubmissionsExportError when the request fails or returns a non-2xx status.
 */
export async function downloadSubmissionsCsv(
  dependencies: Partial<SubmissionsCsvDownloadDependencies> = {},
): Promise<void> {
  const { fetch, saveFile, now } = { ...DEFAULT_DEPENDENCIES, ...dependencies };

  // A rejected fetch means no HTTP response was received; it is reported as
  // status 0 so the UI treats it like any other transient failure.
  let response: Response;
  try {
    response = await fetch(SUBMISSIONS_CSV_EXPORT_PATH);
  } catch {
    throw new SubmissionsExportError(0, 'failed');
  }

  if (!response.ok) {
    throw new SubmissionsExportError(response.status, classifyStatus(response.status));
  }

  // The body is read as text and wrapped with an explicit CSV type so the
  // saved file opens in spreadsheet software regardless of the response's
  // own header. The export is a text document, so no binary handling is needed.
  const body = await response.text();
  const blob = new Blob([body], { type: CSV_MIME_TYPE });
  const date = now().toISOString().slice(0, 10);
  saveFile(blob, `${SUBMISSIONS_CSV_FILENAME_PREFIX}${date}.csv`);
}
