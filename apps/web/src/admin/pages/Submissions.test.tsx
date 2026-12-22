// Submissions page tests: the Export CSV action.
//
// The page is rendered inside a hand-built `AuthContext` value so each test
// controls the signed-in user's permissions directly, and the download
// helper is injected through the page's `download` prop so no request leaves
// the test.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import { AuthContext, type AuthContextValue } from '../auth/AuthProvider.js';
import { SubmissionsExportError } from '../submissions/downloadSubmissionsCsv.js';
import { Submissions } from './Submissions.js';

// Builds an auth context for a signed-in admin holding the given permissions.
function authValue(permissions: string[]): AuthContextValue {
  return {
    user: {
      id: 'user-1',
      email: 'admin@example.com',
      displayName: 'Ada Admin',
      role: 'admin',
      permissions,
      hasProfilePhoto: false,
      isSuperAdmin: false,
      preferences: { themeMode: 'system', sidebarCollapsed: false },
    },
    role: 'admin',
    permissions,
    isLoading: false,
    isAuthenticated: true,
    logout: () => Promise.resolve(),
  };
}

// Renders the page with the given permissions and download double.
function renderPage(permissions: string[], download = vi.fn(() => Promise.resolve())) {
  render(
    <AuthContext.Provider value={authValue(permissions)}>
      <Submissions download={download} />
    </AuthContext.Provider>,
  );
  return { download };
}

describe('Submissions page', () => {
  it('renders the page heading', () => {
    renderPage(['submissions:export']);
    expect(screen.getByRole('heading', { level: 1, name: 'Submissions' })).toBeInTheDocument();
  });

  it('offers Export CSV and downloads on click when the user may export', async () => {
    const { download } = renderPage(['submissions:export']);

    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));

    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
  });

  it('disables the button and shows progress while the download runs', async () => {
    let finish: () => void = () => undefined;
    const download = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    renderPage(['submissions:export'], download);

    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));

    const busy = await screen.findByRole('button', { name: 'Preparing CSV…' });
    expect(busy).toBeDisabled();
    finish();
    expect(await screen.findByRole('button', { name: 'Export CSV' })).toBeEnabled();
  });

  it('reports a failed download in plain language', async () => {
    const download = vi.fn(() => Promise.reject(new SubmissionsExportError(500, 'failed')));
    renderPage(['submissions:export'], download);

    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The export could not be downloaded. Please try again.',
    );
  });

  it('explains a permission refusal from the server', async () => {
    const download = vi.fn(() => Promise.reject(new SubmissionsExportError(403, 'forbidden')));
    renderPage(['submissions:export'], download);

    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your account does not have permission to export submissions.',
    );
  });

  it('asks the user to sign in again when the session has expired', async () => {
    const download = vi.fn(() => Promise.reject(new SubmissionsExportError(401, 'unauthorized')));
    renderPage(['submissions:export'], download);

    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your session has expired. Please sign in again, then retry the export.',
    );
  });

  it('hides the button and explains why when the user lacks the export permission', () => {
    renderPage(['pages:view']);

    expect(screen.queryByRole('button', { name: 'Export CSV' })).toBeNull();
    expect(
      screen.getByText('Your account does not have permission to export submissions.'),
    ).toBeInTheDocument();
  });

  it('warns that the file holds personal data', () => {
    renderPage(['submissions:export']);
    expect(screen.getByText(/contains customers' personal details/i)).toBeInTheDocument();
  });
});
