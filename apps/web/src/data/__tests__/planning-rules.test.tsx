/**
 * planning-rules.test.tsx
 *
 * Verifies that every page and schema gives the same planning permission
 * advice, and that the limits cover the product catalogue.
 */

import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { HeaderProvider } from '../../components/HeaderContext';
import GardenRoom from '../../routes/GardenRoom';
import Landing from '../../routes/Landing';
import { routesMetadata } from '../../routes-metadata';
import { CONFIGURATOR_PRODUCTS } from '../configurator-products';
import { GARDEN_ROOM_FAQS } from '../garden-room-data';
import { HOUSE_EXTENSION_FAQS } from '../house-extension-data';
import { PLANNING_LIMITS_M2 } from '../planning-rules';

/** Props of the planning components rendered by the pages. */
interface PlanningInfoProps {
  body: string;
  statusItems: Array<{ label: string; status: string; tag: string }>;
}
interface HomeFaq {
  title: string;
  description: string;
}

/** Captures the copy that the pages pass to their planning components. */
const { infoButton, miniFaqs } = vi.hoisted(() => ({ infoButton: vi.fn(), miniFaqs: vi.fn() }));

vi.mock('@modular-house/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@modular-house/ui')>()),
  InfoButton: (props: PlanningInfoProps) => {
    infoButton(props);
    return null;
  },
  MiniFAQs: (props: { faqs: HomeFaq[] }) => {
    miniFaqs(props);
    return null;
  },
}));

/** Renders a page in the providers it needs and returns its visible text. */
function renderPage(page: ReactElement): string {
  const { container } = render(
    <MemoryRouter>
      <HeaderProvider>{page}</HeaderProvider>
    </MemoryRouter>,
  );
  return container.textContent ?? '';
}

/** Finds the answer to a question in a route's FAQ schema. */
function getSchemaAnswer(path: string, question: string): string | undefined {
  const faqPage = routesMetadata
    .find((route) => route.path === path)?.seo?.schema
    ?.find((node) => node.type === 'FAQPage');
  const { mainEntity } = faqPage?.data as {
    mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
  };
  return mainEntity.find((entry) => entry.name === question)?.acceptedAnswer.text;
}

describe('planning rules', () => {
  let landingText: string;
  let planningInfo: PlanningInfoProps;
  let homeFaq: HomeFaq | undefined;

  beforeAll(() => {
    landingText = renderPage(<Landing />);
    homeFaq = (miniFaqs.mock.calls[0][0] as { faqs: HomeFaq[] }).faqs
      .find((faq) => faq.title === 'Do I need planning permission?');
    renderPage(<GardenRoom />);
    planningInfo = infoButton.mock.calls[0][0] as PlanningInfoProps;
  });

  it('states the limits in force since 27 July 2026', () => {
    expect(PLANNING_LIMITS_M2).toEqual({
      gardenRoomMax: 30,
      gardenHomeMin: 32,
      gardenHomeMax: 45,
      rearExtensionMax: 45,
    });
  });

  it('covers every catalogue product that is described as exempt', () => {
    const { gardenRoomMax, gardenHomeMin, gardenHomeMax } = PLANNING_LIMITS_M2;

    for (const { slug, dimensions, planningPermission } of CONFIGURATOR_PRODUCTS) {
      const isWithinLimits = dimensions.areaM2 <= gardenRoomMax
        || (dimensions.areaM2 >= gardenHomeMin && dimensions.areaM2 <= gardenHomeMax);
      expect(isWithinLimits, slug).toBe(!planningPermission);
    }
  });

  it('gives the garden room and garden home limits wherever garden rooms are covered', () => {
    const copies = [
      landingText,
      homeFaq?.description,
      planningInfo.body,
      GARDEN_ROOM_FAQS[0].description,
    ];

    for (const copy of copies) {
      expect(copy).toMatch(/\b30 ?(m\u00B2|square metres)/);
      expect(copy).toMatch(/\b32(m\u00B2)? (to|and) 45 ?(m\u00B2|square metres)/);
    }
  });

  it('shows no size as pending on the garden rooms page', () => {
    expect(planningInfo.statusItems.map((item) => item.label))
      .toEqual(['Up to 30m\u00B2', '32m\u00B2 to 45m\u00B2']);
    expect(planningInfo.statusItems.every((item) => item.status === 'active')).toBe(true);
  });

  it('gives the 45 square metre limit for rear extensions', () => {
    expect(homeFaq?.description).toMatch(/rear extensions up to 45m\u00B2/);
    expect(HOUSE_EXTENSION_FAQS[0].description).toMatch(/rear extensions up to 45 square metres/);
  });

  it('repeats the planning answers exactly in the FAQ schemas', () => {
    expect(getSchemaAnswer('/', 'Do I need planning permission?')).toBe(homeFaq?.description);
    expect(getSchemaAnswer('/garden-rooms', GARDEN_ROOM_FAQS[0].title))
      .toBe(GARDEN_ROOM_FAQS[0].description);
  });

  it('does not repeat the superseded limits or pending legislation', () => {
    const copy = JSON.stringify([
      routesMetadata.map((route) => route.seo),
      homeFaq,
      planningInfo,
      GARDEN_ROOM_FAQS,
      HOUSE_EXTENSION_FAQS,
      CONFIGURATOR_PRODUCTS.map((product) => product.description),
    ]);

    expect(copy).not.toMatch(/(up to|under) (25|40) ?(m\u00B2|square metres)/i);
    expect(copy).not.toMatch(/maximum floor area allowed/i);
    expect(copy).not.toMatch(/pending legislation|legislation is being prepared/i);
  });
});
