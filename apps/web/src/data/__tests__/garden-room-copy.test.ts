/**
 * garden-room-copy.test.ts
 *
 * Verifies that the garden room copy given to search engines describes the
 * same sizes as the product catalogue and repeats the page FAQs exactly.
 */

import { describe, expect, it } from 'vitest';
import { routesMetadata } from '../../routes-metadata';
import { CONFIGURATOR_PRODUCTS } from '../configurator-products';
import { GARDEN_ROOM_FAQS } from '../garden-room-data';

/** Shape of the Question nodes nested in the FAQPage schema. */
interface SchemaQuestion {
  name: string;
  acceptedAnswer: { text: string };
}

const seo = routesMetadata.find((route) => route.path === '/garden-rooms')?.seo;

/** Every description published for the page, across all metadata formats. */
const descriptions = [
  seo?.description,
  seo?.openGraph?.description,
  seo?.twitter?.description,
  ...(seo?.schema ?? [])
    .map((node) => (node.data as { description?: string }).description)
    .filter((description) => description?.startsWith('Premium')),
];

describe('garden room copy', () => {
  it('lists every catalogue size in each description', () => {
    // Meta, Open Graph, Twitter, Product and WebPage descriptions.
    expect(descriptions).toHaveLength(5);

    for (const description of descriptions) {
      for (const { dimensions } of CONFIGURATOR_PRODUCTS) {
        expect(description).toContain(`${dimensions.areaM2}m\u00B2`);
      }
    }
  });

  it('keeps the meta description within the length shown in search results', () => {
    expect(seo?.description.length).toBeLessThanOrEqual(160);
  });

  it('repeats the page FAQs exactly in the FAQ schema', () => {
    const faqPage = seo?.schema?.find((node) => node.type === 'FAQPage');
    const { mainEntity } = faqPage?.data as { mainEntity: SchemaQuestion[] };

    expect(mainEntity.map((question) => [question.name, question.acceptedAnswer.text]))
      .toEqual(GARDEN_ROOM_FAQS.map((faq) => [faq.title, faq.description]));
  });

  it('does not mention the retired 35 square metre size', () => {
    const copy = JSON.stringify([seo, GARDEN_ROOM_FAQS]);

    expect(copy).not.toMatch(/\b35 ?(m\u00B2|square metre)/);
  });
});
