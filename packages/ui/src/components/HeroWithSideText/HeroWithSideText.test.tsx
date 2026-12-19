/**
 * HeroWithSideText Tests
 * =============================================================================
 *
 * PURPOSE:
 * 1. Accessibility: guards against an invalid ARIA authoring pattern in the
 *    component's background-image markup: an `aria-label` attribute placed on
 *    an element with no implicit or explicit ARIA role. Per the HTML
 *    Accessibility API Mappings (HTML-AAM), a bare `<picture>` element has no
 *    corresponding role, so `aria-label` on it is never exposed to assistive
 *    technology; the attribute is silently discarded by the accessibility tree.
 *    Refs: specs/013-panel-phase-2/tasks.md T150/T151, DoD-6, constitution V.
 *
 * 2. Explore link visibility: the optional `showExploreLink` prop
 *    (specs/014-info-page/implementation-script.md, section "Worklist", task
 *    T16) hides the bottom-right explore link on pages whose call-to-action
 *    button already targets the next section. The regression case proves that
 *    an existing caller that omits the prop (apps/web/src/routes/Landing.tsx)
 *    renders exactly the same markup as before.
 *
 * =============================================================================
 */

import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup, screen } from '@testing-library/react';
import { HeroWithSideText, type HeroWithSideTextProps } from './HeroWithSideText';

/**
 * Props shaped like the Landing page hero, the existing production caller.
 * Mirrors apps/web/src/routes/Landing.tsx without its router link renderer.
 */
const LANDING_LIKE_PROPS: HeroWithSideTextProps = {
  className: 'landing-hero',
  backgroundImage: '/resource/landing_hero2.png',
  backgroundImageWebP: '/resource/landing_hero2.webp',
  backgroundImageAvif: '/resource/landing_hero2.avif',
  subtitle: 'DISCOVER MODULAR LIVING',
  title: (
    <>
      Steel frame garden rooms, <span className="text-highlight">built to last</span>
    </>
  ),
  description: 'Expand your lifestyle with a bespoke steel frame garden room.',
  button1Text: 'Get a Free Quote',
  button1Link: '/contact',
  exploreText: 'Explore',
  exploreLink: '#landing_features',
};

describe('HeroWithSideText accessibility', () => {
  afterEach(() => {
    cleanup();
  });

  it('does not place aria-label on a <picture> element lacking a supporting role', () => {
    const { container } = render(<HeroWithSideText />);

    const picture = container.querySelector('picture');
    expect(picture).not.toBeNull();

    const hasAriaLabel = picture?.hasAttribute('aria-label') ?? false;
    const hasSupportingRole = picture?.getAttribute('role') === 'img';

    // Invalid pattern: aria-label present but no role="img" to expose it.
    expect(hasAriaLabel && !hasSupportingRole).toBe(false);
  });
});

describe('HeroWithSideText explore link', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders the same markup for an existing caller that omits showExploreLink', () => {
    const withoutProp = render(<HeroWithSideText {...LANDING_LIKE_PROPS} />);
    const markupWithoutProp = withoutProp.container.innerHTML;
    withoutProp.unmount();

    const withDefault = render(<HeroWithSideText {...LANDING_LIKE_PROPS} showExploreLink />);
    expect(withDefault.container.innerHTML).toBe(markupWithoutProp);
  });

  it('shows the explore link by default', () => {
    render(<HeroWithSideText {...LANDING_LIKE_PROPS} />);

    const explore = screen.getByRole('link', { name: 'Explore' });
    expect(explore.getAttribute('href')).toBe('#landing_features');
  });

  it('omits the explore link and its footer column when showExploreLink is false', () => {
    const { container } = render(<HeroWithSideText {...LANDING_LIKE_PROPS} showExploreLink={false} />);

    expect(screen.queryByRole('link', { name: 'Explore' })).toBeNull();
    expect(container.querySelector('.hero-footer-right')).toBeNull();
  });

  it('keeps the call-to-action button, title and description when the explore link is hidden', () => {
    render(<HeroWithSideText {...LANDING_LIKE_PROPS} showExploreLink={false} />);

    expect(screen.getByRole('link', { name: 'Get a Free Quote' }).getAttribute('href')).toBe('/contact');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('built to last');
    expect(screen.getByText('Expand your lifestyle with a bespoke steel frame garden room.')).toBeTruthy();
  });
});
