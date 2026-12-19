/**
 * house-extension-faqs.test.tsx
 *
 * Verifies that the FAQ schema published for the house extensions page matches
 * the questions and answers shown on the page.
 */

import { render } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { HeaderProvider } from '../../components/HeaderContext';
import { HOUSE_EXTENSION_FAQS } from '../../data/house-extension-data';
import HouseExtension from '../../routes/HouseExtension';
import { routesMetadata } from '../../routes-metadata';

/** Shape of the Question nodes nested in the FAQPage schema. */
interface SchemaQuestion {
  '@type': string;
  name: string;
  acceptedAnswer: { '@type': string; text: string };
}

describe('house extension FAQ schema', () => {
  it('contains every question and answer exactly as shown on the page', () => {
    const route = routesMetadata.find((entry) => entry.path === '/house-extensions');
    const schema = route?.seo?.schema?.find((node) => node.type === 'FAQPage');
    const questions = (schema?.data.mainEntity ?? []) as SchemaQuestion[];

    const { container } = render(
      <HelmetProvider>
        <MemoryRouter>
          <HeaderProvider>
            <HouseExtension />
          </HeaderProvider>
        </MemoryRouter>
      </HelmetProvider>,
    );
    const faqSection = container.querySelector('#faq');

    expect(questions).toHaveLength(HOUSE_EXTENSION_FAQS.length);
    for (const question of questions) {
      expect(question['@type']).toBe('Question');
      expect(question.acceptedAnswer['@type']).toBe('Answer');
      expect(faqSection).toHaveTextContent(question.name);
      expect(faqSection).toHaveTextContent(question.acceptedAnswer.text);
    }
  });
});
