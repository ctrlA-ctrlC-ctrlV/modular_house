/**
 * routes-metadata.ts
 *
 * Single source of truth for all public route SEO and sitemap configuration.
 *
 * This module is shared across two execution contexts:
 * - Browser bundle: imported by TemplateLayout to inject <head> metadata at
 *   runtime and during SSR prerendering.
 * - Node.js build scripts: imported by the sitemap generator and prerender
 *   script, which read path and sitemap values without touching React.
 *
 * Design rules:
 * - No React imports. No JSX. No DOM references.
 * - All schema data is expressed as plain SchemaDef objects; the TemplateLayout
 *   component is responsible for assembling them into a @graph block.
 * - The BUILD_TIMESTAMP import from prerender.ts is the single authoritative
 *   timestamp for the entire build. All freshness signals — sitemap <lastmod>,
 *   WebPage.dateModified, WebPage.datePublished, og:article:modified_time —
 *   must reference this value so every artifact carries an identical timestamp.
 *
 * Open-Closed Principle: add new routes by appending entries to the
 * routesMetadata array. Existing entries are unaffected by additions.
 */

import { BUILD_TIMESTAMP } from './build-timestamp';
import { CONFIGURATOR_PRODUCTS } from './data/configurator-products';
import { HOUSE_EXTENSION_FAQS } from './data/house-extension-faqs';
import { BUILDER_CHECKLIST } from './data/how-we-build-checklist';
import { GARDEN_ROOM_PLANNING_ANSWER, HOME_PLANNING_ANSWER } from './data/planning-rules';
import { generatePageSchema, generateWebSiteSchema } from './utils/schema-generators';
import { RouteMetadata } from './types/seo';

/** Garden room sizes in catalogue order, e.g. "15m², 25m², 32m² & 45m²". */
const GARDEN_ROOM_SIZES = CONFIGURATOR_PRODUCTS
  .map((product) => `${product.dimensions.areaM2}m\u00B2`)
  .join(', ')
  .replace(/, ([^,]*)$/, ' & $1');

/**
 * Description of the garden rooms page, shared by its meta, social and schema
 * entries. Search results truncate descriptions beyond about 160 characters.
 */
const GARDEN_ROOM_DESCRIPTION =
  `Premium steel-frame garden rooms in ${GARDEN_ROOM_SIZES} sizes. Planning exemptions available, conditions apply. Built in Dublin. Free quote.`;

/**
 * Schema.org offers for the garden room range, derived from the product
 * catalogue so that the sizes, prices and stock status given to search engines
 * always match the site. A product added to the catalogue gains an offer
 * automatically.
 *
 * Each URL opens the contact page with the product pre-selected, which requires
 * a matching entry in PRODUCT_SLUG_MAP in routes/Contact.tsx. Products that are
 * not in stock are marked as pre-orders and flagged as interest registrations.
 */
const GARDEN_ROOM_OFFERS = CONFIGURATOR_PRODUCTS.map((product) => {
  const { areaM2 } = product.dimensions;
  const contactUrl = `https://modularhouse.ie/contact?product=garden-room-${areaM2}`;

  return {
    '@type': 'Offer',
    name: `${areaM2}m\u00B2 ${product.name}`,
    price: String(product.basePriceCentsInclVat / 100),
    priceCurrency: 'EUR',
    availability: `https://schema.org/${product.inStock ? 'InStock' : 'PreOrder'}`,
    url: product.inStock ? contactUrl : `${contactUrl}&interest=true`,
  };
});

/**
 * Metadata for all public application routes.
 *
 * Each entry provides the route path, SEO configuration (title, description,
 * canonical URL, robots directive, Open Graph, Twitter Card, and JSON-LD
 * schema nodes), and sitemap configuration (priority, changefreq).
 *
 * Routes are ordered by sitemap priority (descending) so the most important
 * pages appear first in iteration order, which improves readability of the
 * generated sitemap.xml.
 */
export const routesMetadata: RouteMetadata[] = [
  // ---------------------------------------------------------------------------
  // Homepage — highest priority; full social + structured data coverage
  // ---------------------------------------------------------------------------
  {
    path: '/',
    seo: {
      title: 'Modular Garden Rooms & House Extensions',
      description: 'Transform your home into modular home. With premium modular house extensions and garden rooms. Modern design, sustainable materials, and fast installation.',
      /**
       * Homepage canonical URL without trailing slash.
       * While the root URL traditionally accepts a trailing slash, this
       * project enforces a site-wide no-trailing-slash convention for
       * consistency. Search engines treat both formats equivalently for
       * the domain root, so this choice does not affect SEO.
       */
      canonicalUrl: 'https://modularhouse.ie',

      /**
       * Extended robots directive for high-value pages.
       * max-image-preview:large — allows search engines to display large image
       *   previews in results, improving click-through rate.
       * max-snippet:-1 — no limit on the length of the search result snippet.
       * max-video-preview:-1 — no limit on video preview duration.
       */
      robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',

      openGraph: {
        type: 'website',
        title: 'Steel Frame Garden Rooms & House Extensions | Modular House',
        description: 'Transform your home into modular home. With premium modular house extensions and garden rooms. Modern design, sustainable materials, and fast installation.',
        // landing_hero.jpg is the deployed JPEG; the .png variant does not
        // exist in public/resource. Social crawlers (LinkedIn, Twitter/X)
        // fetch this URL directly, so it must resolve to a real file.
        image: 'https://modularhouse.ie/resource/landing_hero.jpg',
        imageWidth: 1200,
        imageHeight: 630,
        imageType: 'image/jpeg',
        // og:url matches the canonical URL format (no trailing slash)
        url: 'https://modularhouse.ie',
        siteName: 'Modular House Construction',
        // article:modified_time freshness signal — identical to the build
        // timestamp used in WebPage.dateModified and sitemap <lastmod>.
        article_modified_time: BUILD_TIMESTAMP,
      },

      twitter: {
        cardType: 'summary_large_image',
        site: '@ModularHouse',
        title: 'Steel Frame Garden Rooms & House Extensions',
        image: 'https://modularhouse.ie/resource/landing_hero.jpg',
        imageAlt: 'Steel frame modular house garden room exterior',
      },

      schema: [
        // ------------------------------------------------------------------
        // Organization schema
        // Merged from the inline organizationSchema in Landing.tsx (which is
        // removed in T016) and the prior routes-metadata.ts entry. The
        // contactPoint and sameAs arrays are combined into a single node.
        // ------------------------------------------------------------------
        {
          type: 'Organization',
          data: {
            name: 'Modular House Construction',
            url: 'https://modularhouse.ie',
            logo: 'https://modularhouse.ie/logo_black.png',
            contactPoint: {
              '@type': 'ContactPoint',
              telephone: '+353830280000',
              contactType: 'Customer Service',
            },
            sameAs: [
              'https://www.facebook.com/p/Sdeal-Ltd-61574559341381/',
              'https://www.tiktok.com/@modularhouse.ie',
            ],
          },
        },

        // ------------------------------------------------------------------
        // WebSite schema with SearchAction
        // Emitted on the homepage only. Enables Google's Sitelinks Search Box
        // for branded queries and signals the canonical site identity.
        // ------------------------------------------------------------------
        generateWebSiteSchema(),

        // ------------------------------------------------------------------
        // WebPage + BreadcrumbList schemas
        // Generated for the homepage path. The spread operator flattens the
        // two-element array returned by generatePageSchema into this schema
        // array so the @graph is flat (no nested arrays).
        // ------------------------------------------------------------------
        ...generatePageSchema(
          '/',
          'Modular House Extensions & Garden Rooms',
          'Transform your home into modular home. With premium modular house extensions and garden rooms. Modern design, sustainable materials, and fast installation.',
          BUILD_TIMESTAMP
        ),

        // ------------------------------------------------------------------
        // FAQPage schema
        // The question and answer text below is copied verbatim from the
        // MiniFAQs component props in Landing.tsx, except for the planning
        // answer, which both files import from data/planning-rules.ts. The schema text MUST be
        // identical to the visible page text — paraphrasing invalidates the
        // Google Rich Results eligibility for FAQ rich results.
        // ------------------------------------------------------------------
        {
          type: 'FAQPage',
          data: {
            mainEntity: [
              {
                '@type': 'Question',
                name: 'Why choose Steel Frame over timber or block?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Steel is faster, stronger, and more precise. It builds roughly 30% faster than traditional methods, will never rot, warp, or twist, and offers superior thermal values, keeping your space warm and energy bills low.',
                },
              },
              {
                '@type': 'Question',
                name: 'Do I need planning permission?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: HOME_PLANNING_ANSWER,
                },
              },
              {
                '@type': 'Question',
                name: 'Is my build guaranteed?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Yes. We provide a comprehensive 60-year structural warranty on our steel frames. Because steel is inorganic and durable, you can be confident your investment is protected against the elements for decades.',
                },
              },
            ],
          },
        },
      ],
    },
    sitemap: {
      priority: 1.0,
      changefreq: 'weekly',
    },
  },

  // ---------------------------------------------------------------------------
  // Garden Room — primary product page; full social + structured data coverage
  // ---------------------------------------------------------------------------
  // SEO-optimised title (under 70 chars) and description (under 160 chars)
  // targeting "garden rooms Ireland" and size-specific long-tail queries.
  // ---------------------------------------------------------------------------
  {
    path: '/garden-rooms',
    seo: {
      title: 'Garden Rooms Ireland | Steel Frame from 15m\u00B2 to 45m\u00B2',
      description: GARDEN_ROOM_DESCRIPTION,
      canonicalUrl: 'https://modularhouse.ie/garden-rooms',
      robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',

      openGraph: {
        type: 'website',
        title: 'Garden Rooms Ireland | Steel Frame from 15m\u00B2 to 45m\u00B2',
        description: GARDEN_ROOM_DESCRIPTION,
        // garden_room_hero.png is the deployed file (underscore separator, .png
        // extension). The hyphenated .jpg variant referenced in the original
        // spec does not exist in public/resource.
        image: 'https://modularhouse.ie/resource/garden_room_hero.png',
        imageWidth: 1200,
        imageHeight: 630,
        imageType: 'image/png',
        url: 'https://modularhouse.ie/garden-rooms',
        siteName: 'Modular House Construction',
        article_modified_time: BUILD_TIMESTAMP,
      },

      twitter: {
        cardType: 'summary_large_image',
        site: '@ModularHouse',
        title: 'Garden Rooms Ireland | Steel Frame from 15m\u00B2 to 45m\u00B2',
        description: GARDEN_ROOM_DESCRIPTION,
        image: 'https://modularhouse.ie/resource/garden_room_hero.png',
        imageAlt: 'Steel frame garden room exterior',
      },

      schema: [
        // ------------------------------------------------------------------
        // Product Schema with Offer Pricing
        // ------------------------------------------------------------------
        // Each offer represents a distinct garden room size with its
        // corresponding base price. The `price` property is REQUIRED by
        // Google Search Console for Product rich results eligibility.
        // The offers are derived from the product catalogue; see
        // GARDEN_ROOM_OFFERS above.
        // ------------------------------------------------------------------
        {
          type: 'Product',
          data: {
            name: 'Garden Room',
            description: GARDEN_ROOM_DESCRIPTION,
            // IMAGE PROPERTY (REQUIRED)
            // Google Search Console requires an image for Product rich results.
            // This URL matches the Open Graph image used for social sharing.
            image: 'https://modularhouse.ie/resource/garden_room_hero.png',
            brand: {
              '@type': 'Brand',
              name: 'Modular House',
            },
            offers: GARDEN_ROOM_OFFERS,
          },
        },

        // ------------------------------------------------------------------
        // FAQPage schema
        // ------------------------------------------------------------------
        // The question and answer text below is copied verbatim from the
        // GARDEN_ROOM_FAQS constant in data/garden-room-data.ts. The data
        // is inlined here (rather than imported) because this file is shared
        // across both the browser bundle and Node.js build scripts via
        // tsconfig.node.json, which cannot resolve React-dependent modules.
        //
        // IMPORTANT: The schema text MUST remain byte-identical to the
        // visible page content rendered by the AccordionFAQ component.
        // Google's FAQPage Rich Results validator compares structured data
        // against the on-page text; any divergence invalidates eligibility.
        // The planning answer is shared through data/planning-rules.ts. For
        // the other questions, change both garden-room-data.ts AND this
        // inlined copy simultaneously.
        // ------------------------------------------------------------------
        {
          type: 'FAQPage',
          data: {
            mainEntity: [
              {
                '@type': 'Question',
                name: 'Do I need planning permission for a garden room?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: GARDEN_ROOM_PLANNING_ANSWER,
                },
              },
              {
                '@type': 'Question',
                name: 'How long does it take to build a garden room?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'From order confirmation to handover, a typical Modular House garden room takes 6 to 8 weeks. This includes 1 to 2 weeks of off-site steel frame fabrication, 1 week of foundation preparation, and 4 to 5 weeks of on-site assembly, insulation, and interior finishing. Actual timelines may vary based on site conditions and chosen specification.',
                },
              },
              {
                '@type': 'Question',
                name: 'What sizes of garden rooms do you offer?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'We currently offer four standard sizes: 15 square metres (The Compact), 25 square metres (The Studio), 32 square metres (The Living), and 45 square metres (The Grand). Each model can be customised with different layouts and exterior/interior finishes to suit your specific needs. If you have a bespoke size or specification in mind, simply get in touch through our contact form and our design team will tailor a solution to match your vision.',
                },
              },
              {
                '@type': 'Question',
                name: 'How is the garden room insulated and heated?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Every garden room is insulated with a 90mm rock wool and 100mm EPS system. Double-glazed UPVC windows and doors are fitted as standard, with a triple glazing upgrade available for enhanced thermal and acoustic performance. A full consumer-unit-ready electrical package is included supporting electric panel heaters, the space will be warm and comfortable to use year-round.',
                },
              },
              {
                '@type': 'Question',
                name: 'Can I use the garden room as a home office year-round?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Yes. Our steel-frame construction combined with near 200mm of insulation, double-glazed UPVC windows and doors (with a triple-glazing upgrade available), and a full consumer-unit-ready electrical package maintains a comfortable temperature throughout all four seasons. The structures are designed to the same thermal performance standards as a permanent dwelling, ensuring year-round comfort whether used as a home office, studio, or living space.',
                },
              },
              {
                '@type': 'Question',
                name: 'What is included in the price?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'The quoted price for all four models includes the EN1090 steel frame, approximately 200mm of insulation, composite external cladding, laminated flooring, internal electrical wiring with lighting and sockets, double-glazed UPVC windows and doors, foundation works, and a 60-year structural warranty. A triple-glazing upgrade is available as an optional add-on. For The Living (32 m²), The Grand (45 m²), and The Studio en-suite and bedroom layouts, a fully plumbed kitchen and bathroom are also included as standard — appliances are not included. Full pricing details and optional extras can be customised through our online product configurator.',
                },
              },
            ],
          },
        },

        // WebPage + BreadcrumbList schemas for this route.
        ...generatePageSchema(
          '/garden-rooms',
          'Garden Rooms Ireland | Steel Frame from 15m\u00B2 to 45m\u00B2',
          GARDEN_ROOM_DESCRIPTION,
          BUILD_TIMESTAMP
        ),
      ],
    },
    sitemap: {
      priority: 0.9,
      changefreq: 'weekly',
    },
  },

  // ---------------------------------------------------------------------------
  // House Extensions — primary product page; full social + structured data coverage
  // The canonical URL uses the plural form (/house-extensions) for consistency
  // with /garden-rooms and standard SEO conventions for category pages.
  // ---------------------------------------------------------------------------
  {
    path: '/house-extensions',
    seo: {
      title: 'House Extensions Dublin | Steel Frame Home Extensions | Modular House',
      description: 'Looking for a house extension in Dublin? Modular House builds premium steel frame house extensions with fixed-price contracts, A-rated insulation, and a 60-year structural warranty. Get a free quote today.',
      canonicalUrl: 'https://modularhouse.ie/house-extensions',
      robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',

      openGraph: {
        type: 'website',
        title: 'House Extensions Dublin | Steel Frame Extensions | Modular House',
        description: 'Looking for a house extension in Dublin? Modular House builds premium steel frame house extensions with fixed-price contracts, A-rated insulation, and a 60-year structural warranty. Get a free quote today.',
        // hosue-extension1.png is the only available house-extension image in  
        // public/resource/house-extension/. Note the filename contains a typo
        // ("hosue") — the reference below matches the actual deployed filename
        // exactly. Rename the source file to correct the typo when convenient.
        image: 'https://modularhouse.ie/resource/house-extension/house-extension1.png', 
        imageWidth: 1200,
        imageHeight: 630,
        imageType: 'image/png',
        url: 'https://modularhouse.ie/house-extensions',
        siteName: 'Modular House Construction',
        article_modified_time: BUILD_TIMESTAMP,
      },

      twitter: {
        cardType: 'summary_large_image',
        site: '@ModularHouse',
        title: 'House Extensions Dublin | Modular House',
        image: 'https://modularhouse.ie/resource/house-extension/house-extension1.png',
        imageAlt: 'Steel frame house extension in Dublin by Modular House',
      },

      schema: [
        // ------------------------------------------------------------------
        // Product Schema with AggregateOffer Pricing
        // ------------------------------------------------------------------
        // House extensions use variable pricing based on project scope,
        // so AggregateOffer with lowPrice/highPrice is the appropriate
        // schema type. This differs from the garden-room page which uses
        // individual Offer entries with fixed prices for each size.
        //
        // GOOGLE RICH RESULTS REQUIREMENT:
        // Either `price` or `priceSpecification.price` must be specified
        // within offers. For price ranges, AggregateOffer with lowPrice
        // and highPrice satisfies this requirement.
        //
        // PRICE RANGE:
        // EUR 35,000 to 75,000 reflects typical project costs. Update
        // these values when pricing changes to maintain search result
        // accuracy.
        // ------------------------------------------------------------------
        {
          type: 'Product',
          data: {
            name: 'House Extension Dublin — Steel Frame Extensions',
            description: 'Premium steel frame house extensions in Dublin. Fixed-price contracts, A-rated insulation, and 60-year structural warranty.',
            // IMAGE PROPERTY (REQUIRED)
            // Google Search Console requires an image for Product rich results.
            // This URL matches the Open Graph image used for social sharing.
            image: 'https://modularhouse.ie/resource/house-extension/house-extension1.png',
            brand: {
              '@type': 'Brand',
              name: 'Modular House',
            },
            offers: {
              '@type': 'AggregateOffer',
              priceCurrency: 'EUR',
              availability: 'https://schema.org/InStock',
              lowPrice: '35000',
              highPrice: '75000',
              offerCount: 1,
            },
          },
        },

        // FAQPage schema, derived from the FAQ data rendered on the page so that
        // the published text always matches the visible text.
        {
          type: 'FAQPage',
          data: {
            mainEntity: HOUSE_EXTENSION_FAQS.map((faq) => ({
              '@type': 'Question',
              name: faq.title,
              acceptedAnswer: { '@type': 'Answer', text: faq.description },
            })),
          },
        },

        // WebPage + BreadcrumbList schemas for this route.
        ...generatePageSchema(
          '/house-extensions',
          'House Extensions Dublin | Steel Frame Home Extensions | Modular House',
          'Looking for a house extension in Dublin? Modular House builds premium steel frame house extensions with fixed-price contracts, A-rated insulation, and a 60-year structural warranty.',
          BUILD_TIMESTAMP
        ),
      ],
    },
    sitemap: {
      priority: 0.9,
      changefreq: 'weekly',
    },
  },

  // ---------------------------------------------------------------------------
  // Gallery — portfolio page; full social coverage; landing hero as OG image fallback
  // ---------------------------------------------------------------------------
  {
    path: '/gallery',
    seo: {
      title: 'Project Gallery',
      description: 'Explore our portfolio of completed garden rooms and house extensions. See our modern designs and quality craftsmanship in action.',
      canonicalUrl: 'https://modularhouse.ie/gallery',
      robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',

      openGraph: {
        type: 'website',
        title: 'Project Gallery | Modular House',
        description: 'Explore our portfolio of completed garden rooms and house extensions. See our modern designs and quality craftsmanship in action.',
        // landing_hero.jpg is used as the fallback OG image for pages that do
        // not have a dedicated hero asset. It meets the 1200x630 minimum size
        // recommended by Facebook and LinkedIn for summary_large_image cards.
        // Note: landing_hero.png does not exist in public/resource; .jpg is the
        // deployed format.
        image: 'https://modularhouse.ie/resource/landing_hero.jpg',
        imageWidth: 1200,
        imageHeight: 630,
        imageType: 'image/jpeg',
        url: 'https://modularhouse.ie/gallery',
        siteName: 'Modular House Construction',
        article_modified_time: BUILD_TIMESTAMP,
      },

      twitter: {
        cardType: 'summary_large_image',
        site: '@ModularHouse',
        title: 'Project Gallery | Modular House',
        image: 'https://modularhouse.ie/resource/landing_hero.jpg',
        imageAlt: 'Modular house construction gallery',
      },

      schema: [
        // WebPage + BreadcrumbList schemas for this route.
        ...generatePageSchema(
          '/gallery',
          'Project Gallery',
          'Explore our portfolio of completed garden rooms and house extensions. See our modern designs and quality craftsmanship in action.',
          BUILD_TIMESTAMP
        ),
      ],
    },
    sitemap: {
      priority: 0.8,
      changefreq: 'monthly',
    },
  },

  // ---------------------------------------------------------------------------
  // Contact — high-value conversion page; full social + LocalBusiness schema
  // ---------------------------------------------------------------------------
  {
    path: '/contact',
    seo: {
      title: 'Contact Us',
      description: 'Don\'t be a stranger! Get in touch for a free consultation. Discuss your garden room or extension project with our expert team today.',
      canonicalUrl: 'https://modularhouse.ie/contact',
      robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',

      openGraph: {
        type: 'website',
        title: 'Contact Us | Modular House',
        description: 'Don\'t be a stranger! Get in touch for a free consultation. Discuss your garden room or extension project with our expert team today.',
        // landing_hero.jpg is the deployed JPEG; landing_hero.png does not
        // exist in public/resource.
        image: 'https://modularhouse.ie/resource/landing_hero.jpg',
        imageWidth: 1200,
        imageHeight: 630,
        imageType: 'image/jpeg',
        url: 'https://modularhouse.ie/contact',
        siteName: 'Modular House Construction',
        article_modified_time: BUILD_TIMESTAMP,
      },

      twitter: {
        cardType: 'summary_large_image',
        site: '@ModularHouse',
        title: 'Contact Us | Modular House',
        image: 'https://modularhouse.ie/resource/landing_hero.jpg',
        imageAlt: 'Contact Modular House',
      },

      schema: [
        // Existing LocalBusiness schema — retained from the prior routes-metadata.ts entry.
        {
          type: 'LocalBusiness',
          data: {
            name: 'Modular House',
            image: 'https://modularhouse.ie/logo.png',
            telephone: '+353830280000',
            email: 'info@modularhouse.ie',
            address: {
              '@type': 'PostalAddress',
              streetAddress: 'Unit 8, Finches Business Park',
              addressLocality: 'Dublin 22',
              addressCountry: 'Ireland',
            },
            openingHoursSpecification: [
              {
                '@type': 'OpeningHoursSpecification',
                dayOfWeek: [
                  'Monday',
                  'Tuesday',
                  'Wednesday',
                  'Thursday',
                  'Friday',
                ],
                opens: '09:00',
                closes: '17:00',
              },
            ],
          },
        },

        // WebPage + BreadcrumbList schemas for this route.
        ...generatePageSchema(
          '/contact',
          'Contact Us',
          'Don\'t be a stranger! Get in touch for a free consultation. Discuss your garden room or extension project with our expert team today.',
          BUILD_TIMESTAMP
        ),
      ],
    },
    sitemap: {
      priority: 0.8,
      changefreq: 'monthly',
    },
  },

  // ---------------------------------------------------------------------------
  // About — brand page; full social coverage
  // ---------------------------------------------------------------------------
  {
    path: '/about',
    seo: {
      title: 'About Us — Steel Frame Modular Construction Experts',
      description:
        'Meet the team behind Modular House. Specialists in steel-frame modular construction across Ireland — precision-engineered extensions, garden rooms, and new builds delivered in weeks, not months.',
      canonicalUrl: 'https://modularhouse.ie/about',
      robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',

      openGraph: {
        type: 'website',
        title: 'About Us — Steel Frame Modular Construction Experts | Modular House',
        description:
          'Meet the team behind Modular House. Specialists in steel-frame modular construction across Ireland — precision-engineered extensions, garden rooms, and new builds.',
        // 1200 x 630 crop of about_hero.png, which is too large for social previews.
        image: 'https://modularhouse.ie/resource/about/hero.jpg',
        imageWidth: 1200,
        imageHeight: 630,
        imageType: 'image/jpeg',
        url: 'https://modularhouse.ie/about',
        siteName: 'Modular House Construction',
        article_modified_time: BUILD_TIMESTAMP,
      },

      twitter: {
        cardType: 'summary_large_image',
        site: '@ModularHouse',
        title: 'About Us — Steel Frame Modular Construction | Modular House',
        image: 'https://modularhouse.ie/resource/about/hero.jpg',
        imageAlt: 'Brick house with a ground-floor extension opening onto a paved garden',
      },

      schema: [
        // WebPage + BreadcrumbList schemas for this route.
        ...generatePageSchema(
          '/about',
          'About Us — Steel Frame Modular Construction Experts',
          'Meet the team behind Modular House. Specialists in steel-frame modular construction across Ireland — precision-engineered extensions, garden rooms, and new builds delivered in weeks, not months.',
          BUILD_TIMESTAMP
        ),
      ],
    },
    sitemap: {
      priority: 0.7,
      changefreq: 'monthly',
    },
  },

  // ---------------------------------------------------------------------------
  // How We Build — information page (layer explorer and builder checklist);
  // full social + structured data coverage. The FAQPage is generated from
  // BUILDER_CHECKLIST, the same data the visible checklist table renders, so
  // the published questions and answers always match the page
  // (specs/014-info-page/plan.md, section "4. Page and Routing").
  // The sharing image is a 1200 x 630 crop of the hero photograph, written by
  // `pnpm --filter @modular-house/web export:hero`.
  // ---------------------------------------------------------------------------
  {
    path: '/how-we-build',
    seo: {
      title: 'How We Build — What’s Inside Every Modular House',
      description:
        'What’s inside every Modular House, layer by layer: the foundation, walls and roof of our engineered steel structure, and the questions to ask any builder before you buy.',
      canonicalUrl: 'https://modularhouse.ie/how-we-build',
      robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',

      openGraph: {
        type: 'website',
        title: 'How We Build — What’s Inside Every Modular House | Modular House',
        description:
          'What’s inside every Modular House, layer by layer: the foundation, walls and roof of our engineered steel structure, and the questions to ask any builder.',
        image: 'https://modularhouse.ie/resource/how-we-build/how-we-build-share.jpg',
        imageWidth: 1200,
        imageHeight: 630,
        imageType: 'image/jpeg',
        url: 'https://modularhouse.ie/how-we-build',
        siteName: 'Modular House Construction',
        article_modified_time: BUILD_TIMESTAMP,
      },

      twitter: {
        cardType: 'summary_large_image',
        site: '@ModularHouse',
        title: 'How We Build — What’s Inside Every Modular House',
        image: 'https://modularhouse.ie/resource/how-we-build/how-we-build-share.jpg',
        // Same wording as the hero alt text (HOW_WE_BUILD_HERO.imageAlt); that data
        // file imports UI package types, so it cannot be read from this build-script file.
        imageAlt: 'Steel frame going up on site',
      },

      schema: [
        // FAQPage schema: each checklist question with our answer, word for word.
        {
          type: 'FAQPage',
          data: {
            mainEntity: BUILDER_CHECKLIST.map((row) => ({
              '@type': 'Question',
              name: row.question,
              acceptedAnswer: { '@type': 'Answer', text: row.ourAnswer },
            })),
          },
        },

        // WebPage + BreadcrumbList schemas for this route.
        ...generatePageSchema(
          '/how-we-build',
          'How We Build — What’s Inside Every Modular House',
          'What’s inside every Modular House, layer by layer: the foundation, walls and roof of our engineered steel structure, and the questions to ask any builder before you buy.',
          BUILD_TIMESTAMP
        ),
      ],
    },
    sitemap: {
      priority: 0.7,
      changefreq: 'monthly',
    },
  },

  // ---------------------------------------------------------------------------
  // Privacy Policy — legal page; canonical only; no social or schema enrichment
  // ---------------------------------------------------------------------------
  {
    path: '/privacy',
    seo: {
      title: 'Privacy Policy',
      description:
        'Read the Modular House privacy policy. Learn how we collect, use, and protect your personal data, our cookie practices, and your GDPR and CCPA rights.',
      canonicalUrl: 'https://modularhouse.ie/privacy',
      // Legal pages use the minimal robots directive — they are indexable but
      // do not benefit from the extended preview directives used on product pages.
      robots: 'index, follow',
      // No openGraph, no twitter, no schema — intentional per spec.
    },
    sitemap: {
      priority: 0.1,
      changefreq: 'yearly',
    },
  },

  // ---------------------------------------------------------------------------
  // Terms & Conditions — legal page; canonical only; no social or schema enrichment
  // ---------------------------------------------------------------------------
  {
    path: '/terms',
    seo: {
      title: 'Terms & Conditions',
      description: 'Terms and conditions for using our website and services.',
      canonicalUrl: 'https://modularhouse.ie/terms',
      robots: 'index, follow',
      // No openGraph, no twitter, no schema — intentional per spec.
    },
    sitemap: {
      priority: 0.1,
      changefreq: 'yearly',
    },
  },

  // ---------------------------------------------------------------------------
  // Cookie Policy — legal page; canonical only; no social or schema enrichment
  // (Phase 2, plan §2.2 N4). Renders the cookie register table (T055/T056).
  // ---------------------------------------------------------------------------
  {
    path: '/cookie-policy',
    seo: {
      title: 'Cookie Policy',
      description:
        'Read the Modular House cookie policy. See exactly which cookies we set, why, and for how long — the complete, authoritative register.',
      canonicalUrl: 'https://modularhouse.ie/cookie-policy',
      robots: 'index, follow',
      // No openGraph, no twitter, no schema — intentional per spec (matches
      // the /privacy and /terms legal-page convention).
    },
    sitemap: {
      priority: 0.1,
      changefreq: 'yearly',
    },
  },

  // ---------------------------------------------------------------------------
  // 404 catch-all — not pre-rendered as a static page; excluded from sitemap
  // ---------------------------------------------------------------------------
  {
    path: '*',
    seo: {
      title: 'Page Not Found',
      description: 'The page you are looking for does not exist.',
    },
    sitemap: {
      // Excluded from sitemap generation — catch-all routes have no defined URL.
      priority: 0,
      changefreq: 'yearly',
    },
  },
];
