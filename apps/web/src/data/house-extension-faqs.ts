/**
 * House Extension Page -- FAQ Content
 * =============================================================================
 *
 * PURPOSE:
 * Questions and answers shown in the FAQ section of the /house-extensions page.
 * The same entries feed the FAQPage schema in routes-metadata.ts, so the text
 * published to search engines always matches the text on the page.
 *
 * CONSTRAINTS:
 * - No React imports and no imports from @modular-house/ui. The build scripts
 *   type-check this file through tsconfig.node.json, where the UI package is
 *   resolved from its compiled output, which does not exist before it is built.
 * - HouseExtensionFAQ has the same shape as AccordionFAQItem, so the entries
 *   can be passed to the AccordionFAQ component directly.
 *
 * =============================================================================
 */

import { HOUSE_EXTENSION_PLANNING_ANSWER } from './planning-rules';

/** One FAQ entry, structurally identical to AccordionFAQItem. */
export interface HouseExtensionFAQ {
  /** Unique identifier used for ARIA attributes. */
  id: string;
  /** Display number shown to the left of the question, e.g. "01". */
  number: string;
  /** Question text. */
  title: string;
  /** Answer text. */
  description: string;
}

export const HOUSE_EXTENSION_FAQS: HouseExtensionFAQ[] = [
  {
    id: 'he-faq-1',
    number: '01',
    title: 'Do I need planning permission for a house extension in Dublin?',
    description: HOUSE_EXTENSION_PLANNING_ANSWER,
  },
  {
    id: 'he-faq-2',
    number: '02',
    title: 'How long does a house extension in Dublin take to build?',
    description:
      'A typical Modular House extension in Dublin takes 6 to 10 weeks from groundbreaking to handover, depending on size and complexity. This includes 1 to 2 weeks of foundation and structural steelwork, followed by 4 to 8 weeks of envelope, services, and finishing. Our steel-frame system reduces on-site time compared to traditional block construction.',
  },
  {
    id: 'he-faq-3',
    number: '03',
    title: 'What is included in the quoted price?',
    description:
      'Our fixed-price quotation covers structural steelwork, foundations, insulation, external cladding, internal plastering, electrical first and second fix, plumbing, flooring, and all regulatory compliance documentation. Kitchen and bathroom fit-out is available as an add-on package. There are no hidden extras — every line item is disclosed before you sign.',
  },
  {
    id: 'he-faq-4',
    number: '04',
    title: 'Will a house extension in Dublin add value to my home?',
    description:
      'A well-designed house extension in Dublin typically adds between 5% and 15% to the property value, depending on the size, quality of finish, and local market conditions. Extensions that add a bedroom, bathroom, or open-plan living kitchen tend to deliver the strongest returns. Our A-rated insulation and Building Energy Rating compliance further enhance resale appeal.',
  },
  {
    id: 'he-faq-5',
    number: '05',
    title: 'Can I stay in my home during the build?',
    description:
      'Yes. Our steel-frame construction method generates significantly less dust and noise than traditional block building, and the build programme is designed to minimise disruption to daily living. We maintain a clean and safe site throughout, and critical services (water, electricity) are only briefly interrupted during connection phases.',
  },
  {
    id: 'he-faq-6',
    number: '06',
    title: 'Why choose steel frame over traditional block construction?',
    description:
      'Steel-frame construction offers several advantages: faster build times (up to 30% quicker), superior thermal performance through continuous insulation without cold bridges, lighter foundations reducing ground disruption, and dimensional precision from factory-fabricated components. Steel does not rot, warp, or attract insects, and our frames carry a 60-year structural warranty.',
  },
];
