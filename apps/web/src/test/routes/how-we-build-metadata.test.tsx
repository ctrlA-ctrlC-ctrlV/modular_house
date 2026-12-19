/**
 * how-we-build-metadata.test.tsx
 * =============================================================================
 *
 * PURPOSE:
 * Verifies the search and sharing metadata of /how-we-build: the
 * `routesMetadata` entry (title, description, canonical, Open Graph, Twitter
 * card, sitemap priority), its structured data (WebPage, BreadcrumbList and a
 * FAQPage generated from BUILDER_CHECKLIST), the sitemap entry, the sharing
 * image file, and that the route is now served through the real application
 * routes rather than the catch-all.
 *
 * SOURCES:
 * - specs/014-info-page/plan.md, section "4. Page and Routing" (third and
 *   fourth bullets).
 * - specs/014-info-page/implementation-script.md, section "Worklist", task
 *   T18.
 * - Patterns: src/test/routes/house-extension-faqs.test.tsx (FAQ schema) and
 *   src/test/routes/about-sharing-image.test.ts (sharing image).
 *
 * =============================================================================
 */

import path from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import App from '../../App';
import { routesMetadata } from '../../routes-metadata';
import { componentMap } from '../../route-config';
import { BUILDER_CHECKLIST } from '../../data/how-we-build-checklist';
import { HOW_WE_BUILD_HERO } from '../../data/how-we-build-data';
import { generateSitemapXml } from '../../../scripts/sitemap-generator';
import { PUBLIC_DIR } from '../utils/image-files';

/* =============================================================================
   SECTION 1: FIXTURES
   ============================================================================= */

/** Path under test. */
const PATH = '/how-we-build';

/** Canonical URL of the page. */
const PAGE_URL = 'https://modularhouse.ie/how-we-build';

/** Shape of the Question nodes nested in the FAQPage schema. */
interface SchemaQuestion {
  '@type': string;
  name: string;
  acceptedAnswer: { '@type': string; text: string };
}

/** Narrows schema data (typed `unknown` by `SchemaDef`) to a plain object. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Narrows a schema value to the Question node shape. */
function isSchemaQuestion(value: unknown): value is SchemaQuestion {
  return (
    isRecord(value) &&
    typeof value.name === 'string' &&
    isRecord(value.acceptedAnswer) &&
    typeof value.acceptedAnswer.text === 'string'
  );
}

/** Returns the metadata entry of the page, failing the test when it is missing. */
function getRoute(): (typeof routesMetadata)[number] {
  const route = routesMetadata.find((entry) => entry.path === PATH);
  if (!route) {
    throw new Error(`routesMetadata has no entry for ${PATH}`);
  }
  return route;
}

/** Returns the schema node of the given type from the page's metadata. */
function getSchema(type: string): Record<string, unknown> | undefined {
  return getRoute().seo?.schema?.find((node) => node.type === type)?.data;
}

/** Returns every schema node of the page, flattened to their `@type` values. */
function getSchemaTypes(): string[] {
  return (getRoute().seo?.schema ?? []).map((node) => node.type);
}

/* =============================================================================
   SECTION 2: METADATA ENTRY
   ============================================================================= */

describe('/how-we-build metadata', () => {
  it('is listed in routesMetadata and mapped to a component', () => {
    expect(getRoute().path).toBe(PATH);
    expect(componentMap[PATH]).toBeDefined();
  });

  it('declares a title, description and canonical URL', () => {
    const seo = getRoute().seo;
    expect(seo?.title).toBeTruthy();
    expect(seo?.description).toBeTruthy();
    expect(seo?.canonicalUrl).toBe(PAGE_URL);
  });

  it('declares an Open Graph image and a large-image Twitter card using the same image', () => {
    const seo = getRoute().seo;
    expect(seo?.openGraph?.url).toBe(PAGE_URL);
    expect(seo?.openGraph?.image).toMatch(/^https:\/\/modularhouse\.ie\/resource\/how-we-build\//);
    expect(seo?.twitter?.cardType).toBe('summary_large_image');
    expect(seo?.twitter?.image).toBe(seo?.openGraph?.image);
    // routes-metadata.ts repeats the hero alt text as a literal; this keeps the two in step.
    expect(seo?.twitter?.imageAlt).toBe(HOW_WE_BUILD_HERO.imageAlt);
  });

  it('has a sitemap priority of 0.7', () => {
    expect(getRoute().sitemap?.priority).toBe(0.7);
  });
});

/* =============================================================================
   SECTION 3: STRUCTURED DATA
   ============================================================================= */

describe('/how-we-build structured data', () => {
  it('includes WebPage, BreadcrumbList and FAQPage schema', () => {
    expect(getSchemaTypes()).toEqual(expect.arrayContaining(['WebPage', 'BreadcrumbList', 'FAQPage']));
  });

  it('builds the FAQPage from the checklist: each question and our answer, word for word and in order', () => {
    const mainEntity = getSchema('FAQPage')?.mainEntity;
    expect(Array.isArray(mainEntity)).toBe(true);
    const questions = (Array.isArray(mainEntity) ? mainEntity : []).filter(isSchemaQuestion);

    expect(questions).toHaveLength(BUILDER_CHECKLIST.length);
    questions.forEach((question, index) => {
      expect(question['@type']).toBe('Question');
      expect(question.acceptedAnswer['@type']).toBe('Answer');
      expect(question.name).toBe(BUILDER_CHECKLIST[index].question);
      expect(question.acceptedAnswer.text).toBe(BUILDER_CHECKLIST[index].ourAnswer);
    });
  });

  it('names the page in the breadcrumb under Home', () => {
    const items = getSchema('BreadcrumbList')?.itemListElement;
    expect(Array.isArray(items)).toBe(true);
    const names = (Array.isArray(items) ? items : []).map((item: unknown) => (isRecord(item) ? item.name : undefined));

    expect(names).toEqual(['Home', getRoute().seo?.title]);
  });
});

/* =============================================================================
   SECTION 4: SITEMAP AND SHARING IMAGE
   ============================================================================= */

describe('/how-we-build sitemap and sharing image', () => {
  it('appears in the sitemap with priority 0.7', () => {
    const xml = generateSitemapXml('2026-12-18T00:00:00.000Z');
    const entry = /<url>\s*<loc>https:\/\/modularhouse\.ie\/how-we-build<\/loc>[\s\S]*?<\/url>/.exec(xml);

    expect(entry).not.toBeNull();
    expect(entry?.[0]).toContain('<priority>0.7</priority>');
  });

  it('serves a sharing image with the declared size and type', async () => {
    const openGraph = getRoute().seo?.openGraph;
    const image = openGraph?.image ?? '';
    const file = await sharp(path.join(PUBLIC_DIR, new URL(image).pathname)).metadata();

    expect({ width: file.width, height: file.height, type: `image/${file.format}` }).toEqual({
      width: openGraph?.imageWidth,
      height: openGraph?.imageHeight,
      type: openGraph?.imageType,
    });
    expect({ width: file.width, height: file.height }).toEqual({ width: 1200, height: 630 });
  });
});

/* =============================================================================
   SECTION 5: SERVED THROUGH THE APPLICATION ROUTES
   ============================================================================= */

describe('/how-we-build through App', () => {
  beforeAll(() => {
    // TemplateLayout mounts the page-view beacon; keep it off the network (template-layout.test.tsx).
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))));
    Object.defineProperty(navigator, 'sendBeacon', {
      configurable: true,
      value: vi.fn<(url: string, data: Blob) => boolean>(() => true),
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders the page, not the catch-all, at /how-we-build', () => {
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={[PATH]}>
          <App />
        </MemoryRouter>
      </HelmetProvider>,
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('layer by layer');
    expect(document.querySelector('.not-found')).toBeNull();
  });
});
