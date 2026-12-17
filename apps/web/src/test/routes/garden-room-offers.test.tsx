/**
 * garden-room-offers.test.tsx
 *
 * Verifies that the garden room offers published to search engines agree with
 * the product catalogue, and that every offer link pre-selects a product on
 * the contact page.
 */

import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HeaderProvider } from '../../components/HeaderContext';
import { CONFIGURATOR_PRODUCTS } from '../../data/configurator-products';
import Contact from '../../routes/Contact';
import { routesMetadata } from '../../routes-metadata';

/** Shape of the Offer nodes nested in the Product schema. */
interface SchemaOffer {
  name: string;
  price: string;
  priceCurrency: string;
  availability: string;
  url: string;
}

/** Captures the defaults that the contact page passes to its form. */
const { contactForm } = vi.hoisted(() => ({ contactForm: vi.fn() }));

vi.mock('@modular-house/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@modular-house/ui')>()),
  LocationMap: () => null,
  TextWithContactForm: (props: { defaultProduct?: string; defaultMessage?: string }) => {
    contactForm(props);
    return null;
  },
}));

/** Reads the offers from the garden rooms Product schema. */
function getOffers(): SchemaOffer[] {
  const route = routesMetadata.find((entry) => entry.path === '/garden-rooms');
  const product = route?.seo?.schema?.find((node) => node.type === 'Product');
  return (product?.data as { offers: SchemaOffer[] }).offers;
}

/** Renders the contact page at the given query string. */
function renderContact(search: string): void {
  render(
    <MemoryRouter initialEntries={[`/contact${search}`]}>
      <HeaderProvider>
        <Contact />
      </HeaderProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  contactForm.mockClear();
});

describe('garden room offers', () => {
  it('lists one offer per catalogue product', () => {
    expect(getOffers()).toHaveLength(CONFIGURATOR_PRODUCTS.length);
  });

  it.each(CONFIGURATOR_PRODUCTS.map((product, index) => [product.slug, product, index] as const))(
    'matches the size, name, price and stock status of %s',
    (_slug, product, index) => {
      const offer = getOffers()[index];

      expect(offer.name).toContain(`${product.dimensions.areaM2}m\u00B2`);
      expect(offer.name).toContain(product.name);
      expect(Number(offer.price) * 100).toBe(product.basePriceCentsInclVat);
      expect(offer.priceCurrency).toBe('EUR');
      expect(offer.availability).toBe(
        `https://schema.org/${product.inStock ? 'InStock' : 'PreOrder'}`,
      );
    },
  );

  it('marks the 32 and 45 square metre models as in stock', () => {
    const availability = getOffers()
      .filter((offer) => /^(32|45)m/.test(offer.name))
      .map((offer) => offer.availability);

    expect(availability).toEqual(['https://schema.org/InStock', 'https://schema.org/InStock']);
  });

  it('links every offer to a contact form with Garden Room selected', () => {
    for (const offer of getOffers()) {
      contactForm.mockClear();
      renderContact(new URL(offer.url).search);

      expect(contactForm, offer.url).toHaveBeenCalledWith(
        expect.objectContaining({ defaultProduct: 'Garden Room', defaultMessage: undefined }),
      );
    }
  });

  it('keeps the retired 35 square metre link working', () => {
    renderContact('?product=garden-room-35&interest=true');

    expect(contactForm).toHaveBeenCalledWith(
      expect.objectContaining({ defaultProduct: 'Garden Room' }),
    );
  });
});
