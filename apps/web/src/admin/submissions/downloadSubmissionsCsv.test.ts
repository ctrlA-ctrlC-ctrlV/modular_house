// Unit tests for the submissions CSV download helper.
//
// The helper is exercised with injected collaborators only: the authenticated
// fetch, the file-save step and the clock are test doubles typed against
// `SubmissionsCsvDownloadDependencies`, so no network request is made and no
// browser download is triggered.
import { describe, it, expect, vi } from 'vitest';
import {
  downloadSubmissionsCsv,
  SubmissionsExportError,
  SUBMISSIONS_CSV_EXPORT_PATH,
  type SubmissionsCsvDownloadDependencies,
} from './downloadSubmissionsCsv.js';

// Builds a minimal Response stand-in carrying the given status and CSV body.
function csvResponse(status: number, body = 'ID,Email\n1,a\n'): Response {
  return new Response(body, { status, headers: { 'Content-Type': 'text/csv' } });
}

// Decodes a Blob as UTF-8 text. jsdom's Blob implements neither `text()` nor
// interoperates with Node's Response, but its FileReader is complete.
function readBlobText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

// Builds a full dependency set of spies; individual tests override members.
function makeDependencies(
  overrides: Partial<SubmissionsCsvDownloadDependencies> = {},
): SubmissionsCsvDownloadDependencies {
  return {
    fetch: vi.fn(() => Promise.resolve(csvResponse(200))),
    saveFile: vi.fn(),
    now: () => new Date('2026-12-22T09:30:00Z'),
    ...overrides,
  };
}

describe('downloadSubmissionsCsv', () => {
  it('requests the export from the path the API serves', async () => {
    const deps = makeDependencies();

    await downloadSubmissionsCsv(deps);

    expect(SUBMISSIONS_CSV_EXPORT_PATH).toBe('/admin/submissions/export.csv');
    expect(deps.fetch).toHaveBeenCalledWith('/admin/submissions/export.csv');
  });

  it('saves the CSV body under a dated file name', async () => {
    const deps = makeDependencies();

    await downloadSubmissionsCsv(deps);

    expect(deps.saveFile).toHaveBeenCalledTimes(1);
    const [blob, filename] = vi.mocked(deps.saveFile).mock.calls[0];
    expect(filename).toBe('submissions-2026-12-22.csv');
    expect(blob.type).toContain('text/csv');
    expect(await readBlobText(blob)).toBe('ID,Email\n1,a\n');
  });

  it('rejects with reason "forbidden" on 403 and saves nothing', async () => {
    const deps = makeDependencies({ fetch: vi.fn(() => Promise.resolve(csvResponse(403, '{}'))) });

    const error = await downloadSubmissionsCsv(deps).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SubmissionsExportError);
    expect(error).toMatchObject({ status: 403, reason: 'forbidden' });
    expect(deps.saveFile).not.toHaveBeenCalled();
  });

  it('rejects with reason "unauthorized" on 401', async () => {
    const deps = makeDependencies({ fetch: vi.fn(() => Promise.resolve(csvResponse(401, '{}'))) });

    await expect(downloadSubmissionsCsv(deps)).rejects.toMatchObject({
      status: 401,
      reason: 'unauthorized',
    });
  });

  it('rejects with reason "failed" on a server error', async () => {
    const deps = makeDependencies({ fetch: vi.fn(() => Promise.resolve(csvResponse(500, '{}'))) });

    await expect(downloadSubmissionsCsv(deps)).rejects.toMatchObject({
      status: 500,
      reason: 'failed',
    });
  });

  it('rejects with reason "failed" and status 0 when the request itself fails', async () => {
    const deps = makeDependencies({ fetch: vi.fn(() => Promise.reject(new TypeError('offline'))) });

    await expect(downloadSubmissionsCsv(deps)).rejects.toMatchObject({
      status: 0,
      reason: 'failed',
    });
  });
});
