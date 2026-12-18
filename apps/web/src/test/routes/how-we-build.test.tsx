/**
 * how-we-build.test.tsx
 * =============================================================================
 *
 * PURPOSE:
 * Integration tests for the /how-we-build page: it is registered in the
 * route component map, renders one `h1`, composes its sections in the plan's
 * page order, offers the three explorer tabs, and turns a size pick into a
 * quick enquiry submitted with the page's source.
 *
 * RENDERING:
 * Public routes are generated from `routesMetadata`, and the metadata entry
 * for this page arrives in task T18. Until then `App` would resolve
 * /how-we-build to the catch-all, so the page is rendered here through
 * `componentMap['/how-we-build']` inside a router at that URL and the same
 * HeaderProvider that TemplateLayout supplies. Header and footer belong to
 * TemplateLayout and are not part of the page component.
 *
 * SOURCES:
 * - specs/014-info-page/plan.md, section "Summary" (page order) and section
 *   "4. Page and Routing".
 * - specs/014-info-page/implementation-script.md, section "Decisions already
 *   made", item 7 (the quote button opens EnquiryFormModal), and section
 *   "Worklist", task T17.
 *
 * =============================================================================
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useEffect } from 'react';
import { HeaderProvider, useHeaderConfig, type HeaderConfig } from '../../components/HeaderContext';
import { componentMap } from '../../route-config';
import { apiClient } from '../../lib/apiClient';
import { BUILDER_CHECKLIST } from '../../data/how-we-build-checklist';
import { HOW_WE_BUILD_PARTS } from '../../data/how-we-build-data';
import { selectQuoteSizes } from '../../data/how-we-build-sizes';
import { formatPriceCents } from '../../components/ProductConfigurator/utils';

/* =============================================================================
   SECTION 1: TEST DOUBLES AND RENDER HELPERS
   ============================================================================= */

vi.mock('../../lib/apiClient', () => ({
  apiClient: { submitEnquiry: vi.fn() },
}));

/** The mocked enquiry submission, typed against the real client method. */
const submitEnquiry = vi.mocked(apiClient.submitEnquiry);

/** Path under test. */
const PATH = '/how-we-build';

/** Records every header configuration the page sets, to check the overlay header. */
const headerConfigs: HeaderConfig[] = [];

/** Reports the current header configuration into `headerConfigs`. */
function HeaderConfigProbe(): null {
  const { config } = useHeaderConfig();
  useEffect(() => {
    headerConfigs.push(config);
  }, [config]);
  return null;
}

/** Renders the component mapped to /how-we-build at that URL. */
function renderPage(): HTMLElement {
  const Page = componentMap[PATH];
  if (!Page) {
    throw new Error(`componentMap has no entry for ${PATH}`);
  }
  const { container } = render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[PATH]}>
        <HeaderProvider>
          <HeaderConfigProbe />
          <Routes>
            <Route path={PATH} element={<Page />} />
          </Routes>
        </HeaderProvider>
      </MemoryRouter>
    </HelmetProvider>,
  );
  return container;
}

/** Returns the first element matching `selector`, failing the test when it is missing. */
function getSection(container: HTMLElement, selector: string): Element {
  const element = container.querySelector(selector);
  if (!element) {
    throw new Error(`${selector} not found`);
  }
  return element;
}

/** Returns the enquiry form's "Preferred Room Size" input. */
function getRoomSizeInput(): HTMLInputElement {
  const input = screen.getByLabelText(/Preferred Room Size/);
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('Preferred Room Size is not an input');
  }
  return input;
}

/** Picks The Compact and presses the quote button. */
function requestCompactQuote(): void {
  const sizes = screen.getByRole('group', { name: 'Garden room size' });
  fireEvent.click(within(sizes).getByRole('button', { name: /^The Compact/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Get a Free Quote' }));
}

beforeEach(() => {
  submitEnquiry.mockReset();
  submitEnquiry.mockResolvedValue({ ok: true, id: 'test-id', quoteNumber: 'Q0000001' });
  headerConfigs.length = 0;
});

afterEach(() => {
  cleanup();
});

/* =============================================================================
   SECTION 2: REGISTRATION AND STRUCTURE
   ============================================================================= */

describe('/how-we-build page structure', () => {
  it('is registered in the route component map and renders one h1', () => {
    expect(componentMap[PATH]).toBeDefined();
    renderPage();

    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent('What\u2019s inside every Modular House, layer by layer');
  });

  it('sets the header to overlay the hero', () => {
    renderPage();
    expect(headerConfigs.at(-1)).toEqual({ variant: 'dark', positionOver: true });
  });

  it('composes hero, stat strip, explorer intro, explorer, checklist and quote in plan order', () => {
    const container = renderPage();
    const ordered = [
      getSection(container, '.hero-container'),
      getSection(container, 'section.stats-bar'),
      getSection(container, '#explore'),
      getSection(container, '.layer-explorer'),
      getSection(container, '#checklist'),
      getSection(container, '#quote'),
    ];

    for (let index = 1; index < ordered.length; index += 1) {
      const previous = ordered[index - 1];
      const current = ordered[index];
      expect(previous.compareDocumentPosition(current) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it('points the hero call to action at the explorer intro, with no second explore link', () => {
    const container = renderPage();
    const hero = getSection(container, '.hero-container');

    const links = within(hero as HTMLElement).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['#explore']);
    expect(links[0]).toHaveTextContent('See What\u2019s Inside');
  });

  it('uses the dark stat strip with the four stats', () => {
    const container = renderPage();
    const strip = getSection(container, 'section.stats-bar');

    expect(strip).toHaveClass('stats-bar--bg-dark');
    expect(within(strip as HTMLElement).getAllByRole('listitem')).toHaveLength(4);
  });

  it('offers the three explorer tabs in data order', () => {
    renderPage();
    const tabs = screen.getAllByRole('tab');

    expect(tabs.map((tab) => tab.textContent)).toEqual(HOW_WE_BUILD_PARTS.map((part) => part.tabLabel));
    expect(tabs).toHaveLength(3);
  });

  it('lists every checklist row in the builder checklist', () => {
    const container = renderPage();
    const checklist = getSection(container, '#checklist') as HTMLElement;

    expect(within(checklist).getAllByRole('rowheader')).toHaveLength(BUILDER_CHECKLIST.length);
    expect(checklist).toHaveTextContent(BUILDER_CHECKLIST[0].question);
  });

  it('prices the default size from the product catalogue', () => {
    renderPage();
    const studio = selectQuoteSizes().find((size) => size.id === 'studio-25');
    if (!studio) {
      throw new Error('studio-25 missing from the catalogue');
    }

    expect(
      screen.getByText(`${studio.name}, ${studio.areaM2}m\u00b2, from ${formatPriceCents(studio.priceCents)}.`),
    ).toBeInTheDocument();
  });

  it('renders no link to /contact?product=', () => {
    const container = renderPage();
    expect(container.querySelector('a[href^="/contact?product="]')).toBeNull();
  });
});

/* =============================================================================
   SECTION 3: QUOTE REQUEST
   ============================================================================= */

describe('/how-we-build quote request', () => {
  it('opens the quick enquiry form with the picked size in Preferred Room Size', async () => {
    renderPage();
    expect(screen.queryByRole('dialog')).toBeNull();

    requestCompactQuote();

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await waitFor(() => expect(getRoomSizeInput().value).toBe('The Compact (15m\u00b2)'));
  });

  it('submits the enquiry once with the how-we-build source and the size in the message', async () => {
    renderPage();
    requestCompactQuote();
    await waitFor(() => expect(getRoomSizeInput().value).toBe('The Compact (15m\u00b2)'));

    fireEvent.change(screen.getByLabelText(/First Name/), { target: { value: 'Alex' } });
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'alex@example.com' } });
    fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: '0830000000' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Quick enquiry form' }));

    await waitFor(() => expect(submitEnquiry).toHaveBeenCalledTimes(1));
    expect(submitEnquiry).toHaveBeenCalledWith(
      expect.objectContaining({
        firstName: 'Alex',
        email: 'alex@example.com',
        preferredProduct: 'Garden Room',
        message: 'Preferred room size: The Compact (15m\u00b2)',
        sourcePage: 'how-we-build',
      }),
    );
  });
});
