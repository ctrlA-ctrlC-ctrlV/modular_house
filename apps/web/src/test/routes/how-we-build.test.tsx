/**
 * how-we-build.test.tsx
 * =============================================================================
 *
 * PURPOSE:
 * Integration tests for the /how-we-build page: it is registered in the
 * route component map, renders one `h1`, composes its sections in the plan's
 * page order, offers the three explorer tabs, turns a size pick into a
 * quick enquiry submitted with the page's source, and reports reader actions
 * through the typed analytics adapter. A source scan keeps the analytics
 * transport out of the shared UI package.
 *
 * RENDERING:
 * The page is rendered through `componentMap['/how-we-build']` inside a
 * router at that URL and the same HeaderProvider that TemplateLayout
 * supplies, which keeps these tests free of the layout's page-view beacon.
 * Header and footer belong to TemplateLayout and are not part of the page
 * component. Rendering through `App` (the public route generated from
 * `routesMetadata`) is covered by how-we-build-metadata.test.tsx.
 *
 * SOURCES:
 * - specs/014-info-page/plan.md, section "Summary" (page order) and section
 *   "4. Page and Routing".
 * - specs/014-info-page/plan.md, section "5. Analytics" (event table) and
 *   section "Design Principles", item 1 (analytics as injected callbacks).
 * - specs/014-info-page/implementation-script.md, section "Decisions already
 *   made", item 7 (the quote button opens EnquiryFormModal), and section
 *   "Worklist", tasks T17 and T22.
 *
 * =============================================================================
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useEffect } from 'react';
import { HeaderProvider, useHeaderConfig, type HeaderConfig } from '../../components/HeaderContext';
import { componentMap } from '../../route-config';
import { apiClient } from '../../lib/apiClient';
import { trackEvent } from '../../analytics/events';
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

vi.mock('../../analytics/events', () => ({
  trackEvent: vi.fn(),
}));

/** The mocked analytics adapter, typed against the real `trackEvent`. */
const trackEventMock = vi.mocked(trackEvent);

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

/** Returns the first HTML element matching `selector`, failing the test when it is missing. */
function getSection(container: HTMLElement, selector: string): HTMLElement {
  const element = container.querySelector(selector);
  if (!(element instanceof HTMLElement)) {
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
  trackEventMock.mockReset();
  headerConfigs.length = 0;
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, 'clipboard');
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

    const links = within(hero).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['#explore']);
    expect(links[0]).toHaveTextContent('See What\u2019s Inside');
  });

  it('uses the dark stat strip with the four stats', () => {
    const container = renderPage();
    const strip = getSection(container, 'section.stats-bar');

    expect(strip).toHaveClass('stats-bar--bg-dark');
    expect(within(strip).getAllByRole('listitem')).toHaveLength(4);
  });

  it('offers the three explorer tabs in data order', () => {
    renderPage();
    const tabs = screen.getAllByRole('tab');

    expect(tabs.map((tab) => tab.textContent)).toEqual(HOW_WE_BUILD_PARTS.map((part) => part.tabLabel));
    expect(tabs).toHaveLength(3);
  });

  it('sticks the explorer panel to the top of the viewport, since the overlay header scrolls away', () => {
    const container = renderPage();
    const explorer = getSection(container, '.layer-explorer');

    expect(explorer.style.getPropertyValue('--layer-explorer-sticky-desktop')).toBe('0px');
    expect(explorer.style.getPropertyValue('--layer-explorer-sticky-phone')).toBe('0px');
  });

  it('lists every checklist row in the builder checklist', () => {
    const container = renderPage();
    const checklist = getSection(container, '#checklist');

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

/* =============================================================================
   SECTION 4: ANALYTICS WIRING
   =============================================================================
   `trackEvent` is mocked, so these tests assert which events the page sends
   and with which payload; consent and transport are covered by
   src/analytics/events.test.ts. Each payload carries data ids, not labels.
   ============================================================================= */

describe('/how-we-build analytics', () => {
  it('sends tab_view with the part id when another explorer tab is selected', () => {
    renderPage();
    const target = HOW_WE_BUILD_PARTS[1];

    fireEvent.click(screen.getByRole('tab', { name: target.tabLabel }));

    expect(trackEventMock).toHaveBeenCalledWith('tab_view', { tab: target.id });
  });

  it('sends size_pick with the size id when a size is picked', () => {
    renderPage();
    const sizes = screen.getByRole('group', { name: 'Garden room size' });

    fireEvent.click(within(sizes).getByRole('button', { name: /^The Compact/ }));

    expect(trackEventMock).toHaveBeenCalledWith('size_pick', { size: 'compact-15' });
  });

  it('sends quote_click with the picked size id when the quote button is pressed', () => {
    renderPage();

    requestCompactQuote();

    expect(trackEventMock).toHaveBeenCalledWith('quote_click', { size: 'compact-15' });
  });

  it('sends quote_click for the default size when no size was picked', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Get a Free Quote' }));

    expect(trackEventMock).toHaveBeenCalledWith('quote_click', { size: 'studio-25' });
    expect(trackEventMock).not.toHaveBeenCalledWith('size_pick', expect.anything());
  });

  it('sends checklist_copy with an empty payload once the checklist is copied', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const container = renderPage();
    const checklist = getSection(container, '#checklist');

    fireEvent.click(within(checklist).getByRole('button', { name: /Copy/ }));

    await waitFor(() => expect(trackEventMock).toHaveBeenCalledWith('checklist_copy', {}));
    expect(writeText).toHaveBeenCalledTimes(1);
  });

  it('sends nothing on first render', () => {
    renderPage();
    expect(trackEventMock).not.toHaveBeenCalled();
  });
});

/* =============================================================================
   SECTION 5: UI PACKAGE ISOLATION
   =============================================================================
   The UI package exposes analytics only as callback props (plan section
   "Design Principles", item 1). This scan fails when a file under
   packages/ui/src names the page's adapter or a Google Analytics global.
   ============================================================================= */

/** Absolute path of packages/ui/src, resolved from this test file. */
const UI_SOURCE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../packages/ui/src');

/** Identifiers that belong to the analytics transport, never to a UI component. */
const ANALYTICS_TRANSPORT_IDENTIFIERS: ReadonlyArray<string> = ['gtag', 'dataLayer', 'trackEvent'];

/**
 * Identifiers that pre-existing files may still mention, keyed by path
 * relative to packages/ui/src with forward slashes. PromoBanner pushes its own
 * Tag Manager event to `dataLayer` (feature 011-sales-discount); only that
 * identifier is exempt, so a later `gtag` or `trackEvent` in the same file is
 * still reported. No new entry is expected.
 */
const PRE_EXISTING_TRANSPORT_EXEMPTIONS: Readonly<Record<string, ReadonlyArray<string>>> = {
  'components/PromoBanner/PromoBanner.tsx': ['dataLayer'],
  'components/PromoBanner/PromoBanner.test.tsx': ['dataLayer'],
};

/** Returns the transport identifiers that `source` mentions as whole words. */
function findTransportIdentifiers(source: string): string[] {
  return ANALYTICS_TRANSPORT_IDENTIFIERS.filter((identifier) => new RegExp(`\\b${identifier}\\b`).test(source));
}

/**
 * Lists every TypeScript source file under `root`, as forward-slash paths
 * relative to `root`. Directories are excluded explicitly, because a folder
 * name may itself end in `.ts`.
 */
function listSourceFiles(root: string): string[] {
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((relativePath) => /\.(ts|tsx)$/.test(relativePath))
    .filter((relativePath) => statSync(path.join(root, relativePath)).isFile())
    .map((relativePath) => relativePath.split(path.sep).join('/'));
}

describe('UI package analytics isolation', () => {
  it('scans a non-empty packages/ui/src that contains the page components', () => {
    const files = listSourceFiles(UI_SOURCE_ROOT);
    expect(files).toContain('components/LayerExplorer/LayerExplorer.tsx');
    expect(files).toContain('components/BuilderChecklist/BuilderChecklist.tsx');
    expect(files).toContain('components/SizeQuotePicker/SizeQuotePicker.tsx');
  });

  it('has no file that mentions gtag, dataLayer or trackEvent, apart from PromoBanner\'s existing dataLayer push', () => {
    const offenders = listSourceFiles(UI_SOURCE_ROOT).flatMap((relativePath) => {
      const exempt = PRE_EXISTING_TRANSPORT_EXEMPTIONS[relativePath] ?? [];
      const found = findTransportIdentifiers(readFileSync(path.join(UI_SOURCE_ROOT, relativePath), 'utf8'));
      return found.filter((identifier) => !exempt.includes(identifier)).map((identifier) => `${relativePath}: ${identifier}`);
    });

    expect(offenders).toEqual([]);
  });
});
