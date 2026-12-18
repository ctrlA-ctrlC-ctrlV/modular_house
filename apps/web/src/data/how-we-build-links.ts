/**
 * How We Build -- Links From Other Pages
 * =============================================================================
 *
 * PURPOSE:
 * The path of the /how-we-build page and the wording of every link that
 * points to it from elsewhere on the site, so the header, the footer and the
 * product pages cannot drift apart.
 *
 * LAYOUT OF THIS FILE:
 * 1. HOW_WE_BUILD_PATH, the route path (also the key in route-config.tsx and
 *    routes-metadata.ts).
 * 2. Link labels: header navigation, footer navigation, and the contextual
 *    link on the garden room and house extension pages.
 *
 * ARCHITECTURE:
 * Plain constants with no imports, so any file (including build-script files
 * type-checked by tsconfig.node.json) can read them. Labels follow
 * specs/014-info-page/plan.md, section "3.1 Reused" (Header and Footer rows)
 * and section "4. Page and Routing" (last bullet), and
 * specs/014-info-page/design/README.md, section "Page copy outside
 * `content.js`" (Header nav).
 *
 * =============================================================================
 */

/** Route path of the How We Build page. */
export const HOW_WE_BUILD_PATH = '/how-we-build';

/** Label of the page in the header navigation (title case, as the other header items). */
export const HOW_WE_BUILD_NAV_LABEL = 'How We Build';

/** Label of the page in the footer navigation (sentence case, as the plan's Footer row). */
export const HOW_WE_BUILD_FOOTER_LABEL = 'How we build';

/** Label of the contextual link on the garden room and house extension pages. */
export const HOW_WE_BUILD_CONTEXT_LINK_LABEL = 'See what\u2019s inside the walls';
