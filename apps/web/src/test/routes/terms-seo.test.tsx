/**
 * terms-seo.test.tsx
 *
 * Verifies that the head tags of the Terms page come from routes-metadata.ts
 * and are not overridden by the page component.
 */

import { render, waitFor } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from '../../App';
import { routesMetadata } from '../../routes-metadata';

describe('Terms page head tags', () => {
  it('uses the title and description from the route metadata', async () => {
    const seo = routesMetadata.find((route) => route.path === '/terms')?.seo;

    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/terms']}>
          <App />
        </MemoryRouter>
      </HelmetProvider>,
    );

    await waitFor(() => {
      expect(document.title).toBe(`${seo?.title} | Modular House`);
    });

    const descriptions = document.head.querySelectorAll('meta[name="description"]');
    expect(descriptions).toHaveLength(1);
    expect(descriptions[0]).toHaveAttribute('content', seo?.description);
    expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
  });
});
