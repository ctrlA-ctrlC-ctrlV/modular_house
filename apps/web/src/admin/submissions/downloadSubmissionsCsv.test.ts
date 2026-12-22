// Unit tests for the submissions CSV download helper.
//
// The helper is exercised with injected collaborators only: the authenticated
// fetch, the file-save step and the clock are test doubles typed against
// `SubmissionsCsvDownloadDependencies`, so no network request is made and no
// browser download is triggered.
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  downloadSubmissionsCsv,
  saveBlobAsFile,
  OBJECT_URL_REVOKE_DELAY_MS,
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

// Reads a Blob's raw bytes, used to assert the byte order mark directly.
function readBlobBytes(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (result instanceof ArrayBuffer) resolve(result);
      else reject(new Error('FileReader did not return an ArrayBuffer'));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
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
    // FileReader's UTF-8 decoder consumes the byte order mark, so the decoded
    // text is the response body unchanged; the mark itself is asserted below.
    expect(await readBlobText(blob)).toBe('ID,Email\n1,a\n');
  });

  it('prefixes the file with a UTF-8 byte order mark so Excel decodes accented names', async () => {
    const deps = makeDependencies({
      fetch: vi.fn(() => Promise.resolve(csvResponse(200, 'First Name\nSeán\n'))),
    });

    await downloadSubmissionsCsv(deps);

    const [blob] = vi.mocked(deps.saveFile).mock.calls[0];
    const bytes = new Uint8Array(await readBlobBytes(blob));
    // EF BB BF is the UTF-8 encoding of U+FEFF.
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    // The rest of the file decodes as UTF-8, accents intact.
    expect(await readBlobText(blob)).toBe('First Name\nSeán\n');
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

// The browser save step, exercised against jsdom's real DOM. Only the object
// URL APIs (absent from jsdom) and the anchor's `click` (which would attempt a
// navigation) are replaced.
describe('saveBlobAsFile', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('clicks an attached anchor with the file name, then releases the URL after a delay', () => {
    vi.useFakeTimers();
    const createObjectURL = vi.fn(() => 'blob:mock-export');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }));

    // Records the anchor's state at click time, while it is still in the document.
    const clicked: Array<{ href: string; download: string; attached: boolean }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push({
        href: this.getAttribute('href') ?? '',
        download: this.download,
        attached: document.body.contains(this),
      });
    });

    const blob = new Blob(['ID\n'], { type: 'text/csv' });
    saveBlobAsFile(blob, 'submissions-2026-12-22.csv');

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(clicked).toEqual([
      { href: 'blob:mock-export', download: 'submissions-2026-12-22.csv', attached: true },
    ]);
    // The anchor is removed straight after the click.
    expect(document.querySelector('a[download]')).toBeNull();

    // The URL stays valid until the delay has passed, so the browser can
    // start the download from it.
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(OBJECT_URL_REVOKE_DELAY_MS);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-export');
  });
});
