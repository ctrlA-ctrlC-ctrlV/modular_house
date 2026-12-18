/**
 * how-we-build-links.test.tsx
 * =============================================================================
 *
 * PURPOSE:
 * Verifies that /how-we-build is reachable from the rest of the site: the
 * header navigation, the footer navigation, and a contextual "See what’s
 * inside the walls" link on the garden room and house extension pages. Each
 * link is checked by accessible name and `href`.
 *
 * SOURCES:
 * - specs/014-info-page/plan.md, section "3.1 Reused" (Header and Footer rows)
 *   and section "4. Page and Routing" (last bullet).
 * - specs/014-info-page/design/README.md, section "Page copy outside
 *   `content.js`" (Header nav: "How We Build").
 * - specs/014-info-page/implementation-script.md, section "Worklist", task
 *   T19.
 * - Pattern: src/test/components/footer-cookie-link.test.tsx.
 *
 * =============================================================================
 */

import { cleanup, render, screen, within } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import { HeaderProvider } from '../../components/HeaderContext';
import GardenRoom from '../../routes/GardenRoom';
import HouseExtension from '../../routes/HouseExtension';

/** Path of the page every link must reach. */
const HOW_WE_BUILD_PATH = '/how-we-build';

/** Accessible name of the contextual link on the product pages. */
const CONTEXT_LINK_NAME = 'See what\u2019s inside the walls';

/** Renders an element inside the providers every public page has at runtime. */
function renderWithProviders(element: ReactElement): void {
  render(
    <HelmetProvider>
      <MemoryRouter>
        <HeaderProvider>{element}</HeaderProvider>
      </MemoryRouter>
    </HelmetProvider>,
  );
}

afterEach(() => {
  cleanup();
});

describe('links to /how-we-build', () => {
  it('adds "How We Build" to the header navigation', () => {
    renderWithProviders(<Header />);

    const links = screen.getAllByRole('link', { name: 'How We Build' });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link).toHaveAttribute('href', HOW_WE_BUILD_PATH);
    }
  });

  it('places "How We Build" after "House Extensions" in the header navigation', () => {
    renderWithProviders(<Header />);

    const nav = screen.getAllByRole('navigation')[0];
    const names = within(nav)
      .getAllByRole('link')
      .map((link) => link.textContent?.trim());
    expect(names.indexOf('How We Build')).toBe(names.indexOf('House Extensions') + 1);
  });

  it('adds "How we build" to the footer navigation', () => {
    renderWithProviders(<Footer />);

    const link = screen.getByRole('link', { name: 'How we build' });
    expect(link).toHaveAttribute('href', HOW_WE_BUILD_PATH);
  });

  it('links the garden room page to /how-we-build', () => {
    renderWithProviders(<GardenRoom />);

    const link = screen.getByRole('link', { name: CONTEXT_LINK_NAME });
    expect(link).toHaveAttribute('href', HOW_WE_BUILD_PATH);
  });

  it('links the house extension page to /how-we-build', () => {
    renderWithProviders(<HouseExtension />);

    const link = screen.getByRole('link', { name: CONTEXT_LINK_NAME });
    expect(link).toHaveAttribute('href', HOW_WE_BUILD_PATH);
  });
});
