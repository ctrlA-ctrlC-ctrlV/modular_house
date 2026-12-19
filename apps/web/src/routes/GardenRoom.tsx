/**
 * GardenRoom Route Component
 * =============================================================================
 *
 * PURPOSE:
 * Top-level page component for the /garden-room route. Renders the garden room
 * product landing page using shared UI components from @modular-house/ui and
 * centralised data constants from ../data/garden-room-data.
 *
 * LAYOUT (9-section design):
 * Section 1 — Hero (HeroBoldBottomText + "Explore Our Ranges" anchor link)
 * Section 2 — Product Showcase (ProductShowcase — 50/50 split: product grid + features/warranties)
 * Section 3 — Product Range (ProductRangeGrid — detail cards)
 * Section 4 — Why Steel Frame (FeatureSection)
 * Section 5 — Planning Permission (TwoColumnSplitLayout)
 * Section 6 — Gallery (FullMassonryGallery)
 * Section 7 — Testimonials (TestimonialGrid)
 * Section 8 — FAQ (AccordionFAQ)
 * Section 9 — CTA (ContactFormWithImageBg)
 *
 * ARCHITECTURE:
 * - Header is configured for dark variant with position overlay so it sits
 *   transparently over the hero background image.
 * - A custom LinkRenderer bridges React Router's Link component into the
 *   shared UI library, which is router-agnostic by design.
 * - Product data is imported from a centralised data file so this component
 *   remains purely presentational.
 *
 * =============================================================================
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  HeroBoldBottomText,
  ProductRangeGrid,
  //ProductShowcase,
  InfiniteMasonryGallery,
  FeatureSection,
  TestimonialGrid,
  AccordionFAQ,
  ContactFormWithImageBg,
  QuickViewModal,
  ComparisonSection,
  InfoButton,
  GoBespokeBanner,
  EnquiryFormModal,
  type ContactFormData,
  type EnquiryFormData,
  type LinkRenderer,
  type ProductCard,
  type QuickViewProduct,
} from '@modular-house/ui';
import { apiClient } from '../lib/apiClient';
import { useHeaderConfig } from '../components/HeaderContext';
import {
  //PRODUCT_SHOWCASE_PRODUCTS,
  //PRODUCT_SHOWCASE_FEATURES,
  //PRODUCT_SHOWCASE_WARRANTIES,
  GARDEN_ROOM_PRODUCTS,
  GARDEN_ROOM_FEATURES,
  GARDEN_ROOM_TESTIMONIALS,
  GARDEN_ROOM_FAQS,
  GARDEN_ROOM_QUICK_VIEW,
  INFINITE_GALLERY_IMAGES,
  GARDEN_ROOM_COMPARISON_CATEGORIES,
} from '../data/garden-room-data';
import {
  PLANNING_INFO_BODY,
  PLANNING_SOURCE_URL,
  PLANNING_STATUS_ITEMS,
} from '../data/planning-rules';
import { PROMO_CONFIG } from '../data/promo-config';
import { HOW_WE_BUILD_CONTEXT_LINK_LABEL, HOW_WE_BUILD_PATH } from '../data/how-we-build-links';
import './GardenRoom.css';


/* ---------------------------------------------------------------------------
   Page-Level Sale Pricing Flag
   ---------------------------------------------------------------------------
   Strikethrough pricing on this route is now driven centrally by
   `PROMO_CONFIG.enabled`: enabling the site-wide promotional banner also
   enables the sale-price presentation on the Product Range grid, and
   disabling the banner reverts the grid to the neutral "Turnkey price from"
   layout. The accompanying `priceLabels` object on the promo config
   supplies the customisable copy rendered beside each price row, so
   marketing controls the entire campaign surface from a single file.
   --------------------------------------------------------------------------- */
const SHOW_SALE_PRICES = PROMO_CONFIG.enabled;


const GardenRoom: React.FC = () => {
  /* ---------------------------------------------------------------------------
     Header Configuration
     ---------------------------------------------------------------------------
     Sets the site header to dark variant with absolute positioning so it
     overlays the hero image. The cleanup function resets to the same config
     to prevent flash-of-unstyled-header during route transitions.
     --------------------------------------------------------------------------- */
  /* ---------------------------------------------------------------------------
     Quick View Modal State
     ---------------------------------------------------------------------------
     Tracks which product (if any) is currently displayed in the QuickViewModal
     overlay. `null` means the modal is closed.
     --------------------------------------------------------------------------- */
  const [quickViewProduct, setQuickViewProduct] = useState<QuickViewProduct | null>(null);
  const [isEnquiryOpen, setIsEnquiryOpen] = useState(false);

  const { setHeaderConfig } = useHeaderConfig();
  useEffect(() => {
    setHeaderConfig({ variant: 'dark', positionOver: true });

    return () => {
      setHeaderConfig({ variant: 'dark', positionOver: true });
    };
  }, [setHeaderConfig]);


  /* ---------------------------------------------------------------------------
     Link Renderer
     ---------------------------------------------------------------------------
     Adapter function that injects React Router's <Link> into shared UI
     components. The @modular-house/ui package is router-agnostic; it accepts
     a renderLink prop conforming to the LinkRenderer interface, allowing the
     consuming app to control navigation behaviour.
     --------------------------------------------------------------------------- */
  const renderLink: LinkRenderer = (props) => {
    const { href, children, className, onClick, ...rest } = props;
    return (
      <Link to={href} className={className} onClick={onClick} {...rest}>
        {children}
      </Link>
    );
  };


  /* ---------------------------------------------------------------------------
     Smooth Scroll Handler
     ---------------------------------------------------------------------------
     Scrolls the viewport to the #product-range section when the user clicks
     the "Explore Our Ranges" anchor link. Uses the native scrollIntoView API
     with smooth behaviour for a polished transition.
     --------------------------------------------------------------------------- */
  const handleExploreClick = useCallback((): void => {
    document
      .getElementById('product-range')
      ?.scrollIntoView({ behavior: 'smooth' });
  }, []);


  /* ---------------------------------------------------------------------------
     Contact Form Submission Handler
     ---------------------------------------------------------------------------
     Delegates form data from the ContactFormWithImageBg component to the
     apiClient.submitEnquiry() method. Maps the component's ContactFormData
     interface to the API payload shape expected by the backend. The honeypot
     field ("address") is forwarded as "website" for server-side spam detection.

     This follows the same submission pattern used in Landing.tsx to maintain
     consistency across all contact form instances in the application.
     --------------------------------------------------------------------------- */
  /* ---------------------------------------------------------------------------
     Quick View Handler
     ---------------------------------------------------------------------------
     Called when the user clicks "Quick View" on a ProductRangeGrid card.
     Maps the card index to the corresponding entry in the
     GARDEN_ROOM_QUICK_VIEW array so the modal can display extended data
     (description, specs, lead time) for that product.
     --------------------------------------------------------------------------- */
  const handleQuickView = useCallback((_product: ProductCard, index: number): void => {
    const quickViewData = GARDEN_ROOM_QUICK_VIEW[index];
    if (quickViewData) {
      setQuickViewProduct(quickViewData);
    }
  }, []);


  const handleContactSubmit = useCallback(async (data: ContactFormData): Promise<void> => {
    await apiClient.submitEnquiry({
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      phone: data.phone,
      preferredProduct: data.productType,
      message: data.message,
      consent: data.consent,
      website: data.address,
    });
  }, []);

  const handleEnquirySubmit = useCallback(async (data: EnquiryFormData): Promise<void> => {
    /* Maps the EnquiryFormModal payload to the API schema.
       The roomSize field is a free-text value (e.g. "25m2") and cannot be
       assigned to preferredProduct, which is validated against a strict enum
       ('Garden Room' | 'House Extension') on the backend. Instead, roomSize
       is forwarded inside the message field so the information is preserved
       for the sales team, while preferredProduct uses the correct enum value
       for the page context. */
    await apiClient.submitEnquiry({
      firstName: data.firstName,
      email: data.email,
      phone: data.phone,
      address: data.address,
      preferredProduct: 'Garden Room',
      message: data.roomSize ? `Preferred room size: ${data.roomSize}` : undefined,
      consent: data.consent,
      website: data.website,
      sourcePage: 'garden-room',
    });
  }, []);


  return (
    <>
      {/* ===================================================================
          Section 1 — Hero
          ===================================================================
          Full-width hero banner with bold bottom-aligned text, a primary CTA
          button, and a floating "Explore Our Ranges" anchor link that smooth-
          scrolls to the product range grid below.

          Rendered outside the `.l-container.py-16` wrapper below so it
          reaches the very top of the page (y: 0). The site header overlays
          this section via `positionOver` (see HeaderContext); the `py-16`
          top padding on the container would otherwise push the hero down,
          leaving a blank gap for the transparent header to sit over instead
          of the hero image.
          =================================================================== */}
      <div id="garden_room_hero" className="garden-room__hero">
        <HeroBoldBottomText
          titleLine1="Dublin Manufactured Steel Frame Garden Rooms"
          titleLine2="Built to Last. Designed for Living."
          ctaText="Get a Free Quote"
          ctaLink="#"
          onCtaClick={(e) => {
            e.preventDefault();
            setIsEnquiryOpen(true);
          }}
          backgroundImage="/resource/garden_room_hero.png"
          backgroundImageWebP="/resource/garden_room_hero.webp"
          backgroundImageAvif="/resource/garden_room_hero.avif"
          bigText="Garden Room"
          renderLink={renderLink}
        />

        {/* "Explore Our Ranges" anchor — positioned at the bottom of the hero
            via absolute positioning (see GardenRoom.css). Uses a <button>
            element for accessibility since it triggers an in-page scroll
            action rather than navigating to a new URL. */}
        <button
          type="button"
          className="garden-room__explore-link"
          onClick={handleExploreClick}
          aria-label="Scroll down to explore our garden room range"
        >
          Explore Our Ranges
        </button>
      </div>

      <div className="l-container py-16">
      {/* ===================================================================
          Section 2 — Product Range (Detail Cards)
          ===================================================================
          Displays four garden room product cards (15, 25, 32, 45 square
          metres) in a responsive grid. Product data is sourced from the
          centralised GARDEN_ROOM_PRODUCTS constant in garden-room-data.ts.
          This is the scroll target for the ProductShowcase rows above.

          The InfoButton is rendered via headerContent to display a compact
          "i" trigger that opens a modal with planning permission information.
          This replaces the full-width InfoBanner to reduce screen real estate
          consumption within the product grid header.
          =================================================================== */}
      <div id="product-range">
        <ProductRangeGrid
          eyebrow="OUR RANGE"
          title="Choose Your Garden Room"
          description={<>We design, manufacture every garden room in-house from our Dublin factory. Built for home offices, studios, gyms, guest suites, and more.<br /><br />We offer free site visit for the greater Dublin Area.</>}
          headerContent={
            <InfoButton
              triggerLabel="Do I need Planning Permission?"
              eyebrow="Regulations"
              heading="Do You Need Planning Permission?"
              headingLevel={3}
              body={PLANNING_INFO_BODY}
              statusItems={PLANNING_STATUS_ITEMS}
              link={{
                href: PLANNING_SOURCE_URL,
                text: 'Learn More About Planning',
                openInNewTab: true,
              }}
              ariaLabel="Planning permission information"
            />
          }
          products={GARDEN_ROOM_PRODUCTS}
          renderLink={renderLink}
          onQuickView={handleQuickView}
          /* Opt this page into the strikethrough sale price presentation.
             When `SHOW_SALE_PRICES` is true (i.e. the promo campaign is
             enabled in `promo-config.ts`), each card that carries an
             `originalPrice` renders the struck-through original alongside
             the current price with the campaign's customisable labels;
             otherwise, the grid falls back to the neutral
             "Turnkey price from" layout. */
          showOriginalPrice={SHOW_SALE_PRICES}
          originalPriceLabel={PROMO_CONFIG.priceLabels.original}
          salePriceLabel={PROMO_CONFIG.priceLabels.sale}
        />

        {/* Quick View Modal — renders as a full-screen overlay when a user
            clicks "Quick View" on any product card. Closed via backdrop click,
            Escape key, or the close button inside the modal. */}
        <QuickViewModal
          product={quickViewProduct}
          onClose={() => setQuickViewProduct(null)}
          renderLink={renderLink}
        />
      </div>

      {/* ===================================================================
          Section 3 — Go Bespoke Banner
          ===================================================================
          Full-width dark CTA banner positioned after the product range grid
          and before the construction comparison section. Targets visitors
          whose requirements are not met by the four standard garden room
          sizes. The CTA scrolls to the contact form at the bottom of the
          page so the user can submit a bespoke enquiry.
          =================================================================== */}
      <div id="go-bespoke">
        <GoBespokeBanner
          eyebrow="Bespoke Builds"
          heading={
            <>
              Nothing catching your eye?<br />
              <em>Go Bespoke.</em>
              <span className="go-bespoke__wink" aria-hidden="true">{' '}&#10022;</span>
            </>
          }
          subtext={
            <>
              Our four standard sizes cover most needs — but not every garden is
              standard.{' '}
              <strong>
                Odd-shaped site, specific layout, or something we haven&apos;t
                thought of yet?
              </strong>{' '}
              We&apos;ll engineer a steel-frame solution around your exact brief
              — same factory precision, same Dublin build quality.
            </>
          }
          ctaLabel="Design Your Own"
          onCtaClick={() => {
            setIsEnquiryOpen(true);
          }}
          ariaLabel="Custom bespoke garden room enquiry"
        />
      </div>

      {/* ===================================================================
          Section 4 — Product Showcase (50/50 Split)
          ===================================================================
          A 50/50 split section introducing the standardised product line.
          Left: 1×4 product grid with background images, dimensions, and
          prices. Each row smooth-scrolls to the Product Range section on
          click. Right: standard features and warranty coverage.
          =================================================================== 
      
      <div id="product-showcase">
        <ProductShowcase
          productEyebrow="PRODUCT RANGE"
          products={PRODUCT_SHOWCASE_PRODUCTS}
          scrollTargetId="product-range"
          legislationNote={
            <p>
              <strong>Legislation Update:</strong>{' '}
              As of July 2026, Ireland's planning rules just got a lot more generous for garden buildings. Standard garden rooms are now exempt up to 30m² (up from 25m²) — and for the first time, livable garden homes between 32m² and 45m² can be built without a full planning application too, subject to meeting the regulation's conditions.
            </p>
          }
          featuresEyebrow="INCLUDED AS STANDARD"
          features={PRODUCT_SHOWCASE_FEATURES}
          warrantyEyebrow="WARRANTY COVERAGE"
          warranties={PRODUCT_SHOWCASE_WARRANTIES}
        />
      </div> */}

      {/* ===================================================================
          Section 5 — Why Steel Frame
          ===================================================================
          A four-column feature grid presenting the key advantages of steel
          frame construction. Each card includes an icon (from CustomIcons),
          a title, and a descriptive paragraph. The feature data is sourced
          from GARDEN_ROOM_FEATURES in garden-room-data.ts, which uses:
            - measureTape  -> Precision Steel Frame
            - tiles        -> Rapid Build
            - bioEnergy    -> Energy Efficient
            - keyCircle    -> Built to Last

          The section sits on a beige background (#F6F5F0) to provide
          visual separation between the Product Range and Planning
          Permission sections.
          =================================================================== */}
      <div id="why-steel-frame" style={{ backgroundColor: '#F6F5F0' }}>
        <FeatureSection
          topHeading="DUBLIN-MADE GARDEN ROOMS"
          mainHeading="Built in Dublin. Designed for life in Ireland."
          introText={
            <>
              <p>
                At Modular House, we manufacture our own light gauge steel
                frames in Dublin, giving every garden room tighter quality
                control, faster lead times, and a structure built for Irish
                weather from day one.
              </p>
              <p>
                If you are looking for a garden room in Dublin or anywhere in
                Ireland, our system delivers the precision of factory-built
                construction with the warmth, finish, and everyday comfort of a
                fully insulated modern living space.
              </p>
              {/* Contextual link to the layer-by-layer explanation of the
                  structure (specs/014-info-page/plan.md, section "4. Page and
                  Routing", last bullet), placed through the existing
                  `introText` prop so FeatureSection's markup is unchanged. */}
              <p>
                <Link to={HOW_WE_BUILD_PATH}>{HOW_WE_BUILD_CONTEXT_LINK_LABEL}</Link>
              </p>
            </>
          }
          features={GARDEN_ROOM_FEATURES}
        />
      </div>      

      {/* ===================================================================
          Section 6 — Construction Comparison
          ===================================================================
          Side-by-side comparison of three construction methods (LGS Steel
          Frame, Timber Frame, Traditional Brick) across eight performance
          categories. Supports two viewing modes: a data table ("Side by
          Side") and a per-material card view ("Deep Dive"). The CTA links
          to the contact page to capture conversion intent.
          =================================================================== */}
      <div id="construction-comparison" style={{ backgroundColor: '#F6F5F0' }}>
        <ComparisonSection
          categories={GARDEN_ROOM_COMPARISON_CATEGORIES}
          ctaHref="/contact?ref=comparison"
        />
      </div>


      {/* ===================================================================
          Section 7 — Testimonials
          ===================================================================
          Displays customer testimonials in a responsive grid layout. Each
          card includes a quote, the customer's name and location, and a
          star rating. The testimonial data is sourced from the centralised
          GARDEN_ROOM_TESTIMONIALS constant in garden-room-data.ts.

          This section uses the default white background to contrast with
          the beige gallery section above it.
          =================================================================== */}
      <div id="testimonials">
        <TestimonialGrid
          subTitle="WHAT OUR CLIENTS SAY"
          title="Trusted by Homeowners Across Ireland"
          testimonials={GARDEN_ROOM_TESTIMONIALS}
        />
      </div>

      {/* ===================================================================
          Section 8 — Infinite Gallery
          ===================================================================
          Horizontally-scrolling infinite masonry gallery placed directly
          below the Product Showcase. Uses all available garden room and
          sauna images from /public/resource/garden-room/ with AVIF and
          WebP optimised variants. Supports drag, mouse-wheel scrolling,
          momentum, and a full-screen lightbox on click.
          =================================================================== */}
      <div id="infinite-gallery">
        <InfiniteMasonryGallery
          images={INFINITE_GALLERY_IMAGES}
          title=""//"Our Projects"
          eyebrow=""//"GALLERY"
        />
      </div>


      {/* ===================================================================
          Section 9 — FAQ
          ===================================================================
          Frequently asked questions presented in an accordion layout with
          expand/collapse behaviour. Renders 6 FAQ items covering common
          queries about planning permission, build timelines, sizes,
          insulation, year-round use, and pricing inclusions.

          The AccordionFAQ component manages its own toggle state internally,
          supports independent expansion of multiple items, and provides
          full ARIA accessibility (aria-expanded, aria-controls, role="region").

          The GARDEN_ROOM_FAQS data array serves double duty: it populates
          this visual accordion and also feeds the FAQPage JSON-LD schema
          defined in routes-metadata.ts, keeping content and structured
          data in sync automatically.

          The beige background (#F6F5F0) provides visual separation from
          the white Testimonials section above and the upcoming CTA section.
          =================================================================== */}
      <div id="faq" style={{ backgroundColor: '#F6F5F0' }}>
        <AccordionFAQ title="FAQ" faqs={GARDEN_ROOM_FAQS} />
      </div>


      {/* ===================================================================
          Section 10 — CTA (Call to Action)
          ===================================================================
          Full-width contact form section with a background image, positioned
          as the final page section to capture visitor intent after they have
          reviewed the product range, features, gallery, testimonials, and FAQ.

          The ContactFormWithImageBg component renders a right-aligned form
          card overlaid on the background image. Form submission is delegated
          to apiClient.submitEnquiry() via the handleContactSubmit callback.

          The title uses a newline character to create a two-line heading:
            Line 1: "Ready to Start Your"
            Line 2: "Garden Room Project?"

          The background image reuses the landing page hero asset for visual
          consistency across the site's CTA sections.
          =================================================================== */}
      <div id="contact-cta">
        <ContactFormWithImageBg
          backgroundImage="/resource/background-1.jpg"
          title={"Ready to Start Your\nGarden Room Project?"}
          onSubmit={handleContactSubmit}
        />
      </div>

      {/* Quick Enquiry Popup — triggered by Hero CTA and Go Bespoke CTA */}
      <EnquiryFormModal
        isOpen={isEnquiryOpen}
        onClose={() => setIsEnquiryOpen(false)}
        onSubmit={handleEnquirySubmit}
      />

      </div>
    </>
  );
};

export default GardenRoom;
