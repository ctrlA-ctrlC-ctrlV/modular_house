/**
 * How We Build Page -- Builder Checklist Content
 * =============================================================================
 *
 * PURPOSE:
 * The nine rows of the "Questions to ask any builder" table on /how-we-build.
 * The same rows feed the page's FAQPage schema in routes-metadata.ts (question
 * and our answer), so the text published to search engines always matches
 * the visible table.
 *
 * CONSTRAINTS:
 * - No React imports and no imports from @modular-house/ui. The build scripts
 *   type-check this file through tsconfig.node.json, where the UI package is
 *   resolved from its compiled output, which does not exist before it is
 *   built (specs/014-info-page/implementation-script.md, section "Decisions
 *   already made", item 2).
 * - Text is copied word for word from the `checklist` array of
 *   specs/014-info-page/design/canvas/content.js, where each row is
 *   `[question, ourAnswer, whyItMatters]`. The ids are slugs written for this
 *   file. The canvas copy is marked draft (specs/014-info-page/plan.md,
 *   section "8. Open Before Launch").
 * - The section heading, intro, button and column labels are page copy and
 *   live with the rest of the page data, not here.
 *
 * EXTENSION POINTS:
 * A new question is a new row; the table, the copy button and the FAQPage
 * schema pick it up without code changes.
 *
 * =============================================================================
 */

import type { BuilderChecklistRow } from '../types/how-we-build';

/** Rows of the builder checklist, in the order shown on the page. */
export const BUILDER_CHECKLIST: ReadonlyArray<BuilderChecklistRow> = [
  {
    id: 'frame-material',
    question: 'What is the frame made of?',
    ourAnswer: 'EN1090 light gauge steel, engineered off-site',
    whyItMatters: "Steel won't rot, warp or attract insects.",
  },
  {
    id: 'structural-warranty',
    question: 'What structural warranty do I get?',
    ourAnswer: '60 years on the steel frame',
    whyItMatters: 'It shows how long the builder expects the structure to last.',
  },
  {
    id: 'wall-insulation',
    question: 'How much insulation is in the walls, and does any of it run outside the frame?',
    ourAnswer: '190mm, including 100mm wrapped outside the frame',
    whyItMatters: 'Insulation outside the frame stops cold spots and condensation.',
  },
  {
    id: 'roof-insulation',
    question: 'How much insulation is in the roof?',
    ourAnswer: '350mm: 300mm Rockwool plus 50mm EPS',
    whyItMatters: 'Heat rises, so the roof matters most.',
  },
  {
    id: 'under-floor',
    question: 'What is under the floor?',
    ourAnswer: '100mm EPS, a damp-proof membrane and a concrete slab',
    whyItMatters: 'A warm floor and a dry room.',
  },
  {
    id: 'roof-covering',
    question: 'What is the roof covering?',
    ourAnswer: 'A one-piece EPDM rubber membrane on an 18mm deck',
    whyItMatters: 'No joints for water to find.',
  },
  {
    id: 'breather-membrane',
    question: 'Is there a breather membrane in the walls?',
    ourAnswer: 'Yes, behind the external insulation',
    whyItMatters: 'It keeps rain off the structure while letting the wall breathe.',
  },
  {
    id: 'finished-price',
    question: 'Is the price finished inside and out?',
    ourAnswer: 'Yes, turnkey, with your choice of finishes',
    whyItMatters: 'Some quotes cover the shell only.',
  },
  {
    id: 'build-time',
    question: 'How long will the build take?',
    ourAnswer: 'Roughly 30% faster than traditional methods',
    whyItMatters: 'Less disruption at home.',
  },
];
