/**
 * SizeQuotePicker Unit Tests
 * =============================================================================
 *
 * PURPOSE:
 * Validates the contract of `SizeQuotePicker`: one pressed button in a
 * labelled group, the polite live summary, the `onSizePick` and
 * `onQuoteRequest` callbacks, the fallback for an unknown default size, the
 * `tel:` phone link, prices taken only from props through `formatPrice`, and
 * the size grid at each design width.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.2 New components", SizeQuotePicker;
 * specs/014-info-page/implementation-script.md, section "Worklist", task T15;
 * specs/014-info-page/design/README.md, section "Page copy outside
 * `content.js`", Quote.
 *
 * ENVIRONMENT:
 * Vitest browser mode (Playwright, Chromium).
 *
 * =============================================================================
 */

import { describe, it, expect, afterEach, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import { SizeQuotePicker, type SizeQuotePickerProps, type QuoteSizeOption } from './SizeQuotePicker';

/* =============================================================================
   FIXTURES
   ============================================================================= */

/** Generic sizes; prices are fixture values in cents, not catalogue prices. */
const SIZES: ReadonlyArray<QuoteSizeOption> = [
  { id: 'small', name: 'The Small', areaM2: 10, priceCents: 1_000_000 },
  { id: 'medium', name: 'The Medium', areaM2: 20, priceCents: 2_050_000 },
  { id: 'large', name: 'The Large', areaM2: 30, priceCents: 3_000_000 },
  { id: 'huge', name: 'The Huge', areaM2: 40, priceCents: 4_000_000 },
];

/** Whole-euro formatter for the fixtures: 2_050_000 cents -> '€20,500'. */
function formatEuro(cents: number): string {
  return `€${Math.round(cents / 100).toLocaleString('en-IE')}`;
}

/** Signatures of the callbacks, used to type the test doubles. */
type SizeCallback = (sizeId: string) => void;

/** Renders the picker with the fixture data and optional overrides. */
function renderPicker(overrides: Partial<SizeQuotePickerProps> = {}): ReturnType<typeof render> {
  return render(
    <SizeQuotePicker
      kicker="Ready when you are"
      heading="Pick a size and we will send you a free quote"
      copy="Every size is built the same way. Prefer to talk it through? Call us on"
      phone={{ display: '+353 1 234 5678', href: 'tel:+35312345678' }}
      groupLabel="Room size"
      sizes={SIZES}
      defaultSizeId="medium"
      formatPrice={formatEuro}
      ctaLabel="Get a Free Quote"
      onQuoteRequest={() => undefined}
      {...overrides}
    />,
  );
}

/** Returns the size buttons inside the labelled group. */
function getSizeButtons(): HTMLElement[] {
  return within(screen.getByRole('group', { name: 'Room size' })).getAllByRole('button');
}

/** Returns the names of the pressed size buttons. */
function getPressedNames(): string[] {
  return getSizeButtons()
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.querySelector('.size-quote-picker__size-name')?.textContent ?? '');
}

/** Returns the live summary sentence. */
function getSummaryText(): string {
  const summary = document.querySelector('.size-quote-picker__summary-text');
  if (!summary) {
    throw new Error('Summary missing');
  }
  return summary.textContent ?? '';
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/* =============================================================================
   TESTS
   ============================================================================= */

describe('SizeQuotePicker', () => {
  describe('structure', () => {
    it('renders the kicker, a level-2 heading and the copy', () => {
      renderPicker();
      expect(screen.getByText('Ready when you are')).toBeTruthy();
      expect(
        screen.getByRole('heading', { level: 2, name: 'Pick a size and we will send you a free quote' }),
      ).toBeTruthy();
      expect(screen.getByText(/Every size is built the same way/)).toBeTruthy();
    });

    it('renders the phone number as a `tel:` link at the end of the copy', () => {
      renderPicker();
      const link = screen.getByRole('link', { name: '+353 1 234 5678' });
      expect(link.getAttribute('href')).toBe('tel:+35312345678');
      expect(link.closest('p')?.textContent).toBe(
        'Every size is built the same way. Prefer to talk it through? Call us on +353 1 234 5678.',
      );
    });

    it('renders one size button per size in a labelled group, with name and meta line', () => {
      renderPicker();
      const buttons = getSizeButtons();
      expect(buttons).toHaveLength(SIZES.length);
      buttons.forEach((button) => expect(button.getAttribute('type')).toBe('button'));
      expect(buttons[1].textContent).toBe('The Medium20m² · from €20,500');
    });

    it('renders the quote action as a button, not a link, and no contact link', () => {
      const { container } = renderPicker();
      const cta = screen.getByRole('button', { name: 'Get a Free Quote' });
      expect(cta.tagName).toBe('BUTTON');
      expect(cta.getAttribute('type')).toBe('button');
      expect(container.querySelector('a[href*="/contact"]')).toBeNull();
    });
  });

  describe('selection', () => {
    it('presses exactly the default size on first render', () => {
      renderPicker();
      expect(getPressedNames()).toEqual(['The Medium']);
      getSizeButtons().forEach((button) => expect(button.hasAttribute('aria-pressed')).toBe(true));
    });

    it('shows the summary of the default size in a polite live region', () => {
      renderPicker();
      expect(getSummaryText()).toBe('The Medium, 20m², from €20,500.');
      const region = document.querySelector('.size-quote-picker__summary');
      expect(region?.getAttribute('aria-live')).toBe('polite');
      expect(region?.textContent).toContain('Your quote request');
    });

    it('updates the pressed button and the summary on pick, and calls `onSizePick` once', () => {
      const onSizePick = vi.fn<SizeCallback>();
      renderPicker({ onSizePick });
      fireEvent.click(getSizeButtons()[3]);
      expect(getPressedNames()).toEqual(['The Huge']);
      expect(getSummaryText()).toBe('The Huge, 40m², from €40,000.');
      expect(onSizePick).toHaveBeenCalledTimes(1);
      expect(onSizePick).toHaveBeenCalledWith('huge');
    });

    it('does not call `onSizePick` when the pressed size is picked again', () => {
      const onSizePick = vi.fn<SizeCallback>();
      renderPicker({ onSizePick });
      fireEvent.click(getSizeButtons()[1]);
      expect(onSizePick).not.toHaveBeenCalled();
      expect(getPressedNames()).toEqual(['The Medium']);
    });

    it('falls back to the first size when `defaultSizeId` is unknown', () => {
      renderPicker({ defaultSizeId: 'no-such-size' });
      expect(getPressedNames()).toEqual(['The Small']);
      expect(getSummaryText()).toBe('The Small, 10m², from €10,000.');
    });
  });

  describe('quote request', () => {
    it('calls `onQuoteRequest` once with the default size', () => {
      const onQuoteRequest = vi.fn<SizeCallback>();
      renderPicker({ onQuoteRequest });
      fireEvent.click(screen.getByRole('button', { name: 'Get a Free Quote' }));
      expect(onQuoteRequest).toHaveBeenCalledTimes(1);
      expect(onQuoteRequest).toHaveBeenCalledWith('medium');
    });

    it('calls `onQuoteRequest` once with the picked size', () => {
      const onQuoteRequest = vi.fn<SizeCallback>();
      renderPicker({ onQuoteRequest });
      fireEvent.click(getSizeButtons()[0]);
      fireEvent.click(screen.getByRole('button', { name: 'Get a Free Quote' }));
      expect(onQuoteRequest).toHaveBeenCalledTimes(1);
      expect(onQuoteRequest).toHaveBeenCalledWith('small');
    });

    it('disables the quote button and renders no group when there are no sizes', () => {
      const onQuoteRequest = vi.fn<SizeCallback>();
      renderPicker({ sizes: [], onQuoteRequest });
      expect(screen.queryByRole('group')).toBeNull();
      const cta = screen.getByRole('button', { name: 'Get a Free Quote' });
      expect(cta.hasAttribute('disabled')).toBe(true);
      fireEvent.click(cta);
      expect(onQuoteRequest).not.toHaveBeenCalled();
    });
  });

  describe('prices', () => {
    it('shows prices only through `formatPrice`, called with the size prices in cents', () => {
      const formatPrice = vi.fn<(cents: number) => string>((cents) => `P${cents}`);
      renderPicker({ formatPrice });
      expect(formatPrice.mock.calls.map(([cents]) => cents)).toEqual(
        expect.arrayContaining(SIZES.map((size) => size.priceCents)),
      );
      expect(getSizeButtons()[2].textContent).toContain('from P3000000');
      expect(getSummaryText()).toBe('The Medium, 20m², from P2050000.');
    });

    it('follows a price change in props', () => {
      const { rerender } = renderPicker();
      const repriced = SIZES.map((size) => (size.id === 'medium' ? { ...size, priceCents: 2_200_000 } : size));
      rerender(
        <SizeQuotePicker
          kicker="Ready when you are"
          heading="Pick a size and we will send you a free quote"
          copy="Every size is built the same way. Prefer to talk it through? Call us on"
          phone={{ display: '+353 1 234 5678', href: 'tel:+35312345678' }}
          groupLabel="Room size"
          sizes={repriced}
          defaultSizeId="medium"
          formatPrice={formatEuro}
          ctaLabel="Get a Free Quote"
          onQuoteRequest={() => undefined}
        />,
      );
      expect(getSummaryText()).toBe('The Medium, 20m², from €22,000.');
    });
  });

  describe('customisation', () => {
    it('uses a custom summary label and formatters', () => {
      renderPicker({
        labels: { summary: 'Selected' },
        formatSizeMeta: (size, price) => `${size.areaM2} sq m, ${price}`,
        formatSummary: (size, price) => `${size.name} at ${price}`,
      });
      expect(document.querySelector('.size-quote-picker__summary')?.textContent).toContain('Selected');
      expect(getSizeButtons()[0].textContent).toBe('The Small10 sq m, €10,000');
      expect(getSummaryText()).toBe('The Medium at €20,500');
    });

    it('applies `id` and appends `className` to the section', () => {
      const { container } = renderPicker({ id: 'quote', className: 'page-section' });
      const section = container.querySelector('section');
      expect(section?.id).toBe('quote');
      expect(section?.className).toBe('size-quote-picker page-section');
    });
  });

  describe('responsive layout', () => {
    /* Size grid columns per artboard: 2 on desktop (beside the copy), 4 on tablet, 2 on phone. */
    it.each([
      { width: 1440, columns: 2, padding: '120px 70px' },
      { width: 834, columns: 4, padding: '88px 40px' },
      { width: 390, columns: 2, padding: '64px 20px' },
    ])('lays out $columns size columns with $padding padding at $width px', async ({ width, columns, padding }) => {
      await page.viewport(width, 900);
      const { container } = renderPicker();
      const group = screen.getByRole('group');
      expect(getComputedStyle(group).gridTemplateColumns.split(' ')).toHaveLength(columns);
      const section = container.querySelector('section');
      if (!section) {
        throw new Error('Section missing');
      }
      expect(getComputedStyle(section).padding).toBe(padding);
    });

    it('places the copy beside the controls at 1440px and above them at 834px', async () => {
      await page.viewport(1440, 900);
      const { container, unmount } = renderPicker();
      const intro = container.querySelector('.size-quote-picker__intro');
      const controls = container.querySelector('.size-quote-picker__controls');
      if (!intro || !controls) {
        throw new Error('Columns missing');
      }
      expect(controls.getBoundingClientRect().left).toBeGreaterThan(intro.getBoundingClientRect().right);
      unmount();

      await page.viewport(834, 1112);
      const second = renderPicker();
      const introTablet = second.container.querySelector('.size-quote-picker__intro');
      const controlsTablet = second.container.querySelector('.size-quote-picker__controls');
      if (!introTablet || !controlsTablet) {
        throw new Error('Columns missing');
      }
      expect(controlsTablet.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        introTablet.getBoundingClientRect().bottom,
      );
    });

    it('keeps size buttons and the quote button at least 44px tall, full width quote button on phone', async () => {
      await page.viewport(390, 844);
      const { container } = renderPicker();
      getSizeButtons().forEach((button) => expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(44));
      const cta = screen.getByRole('button', { name: 'Get a Free Quote' });
      expect(cta.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
      const controls = container.querySelector('.size-quote-picker__controls');
      expect(cta.getBoundingClientRect().width).toBeCloseTo(controls?.getBoundingClientRect().width ?? 0, 0);
    });
  });

  describe('host page styles', () => {
    /**
     * The web app styles every heading and paragraph globally
     * (apps/web/src/styles/style.css: `h1..h6` to `--brand-title`, `p` to a
     * mid grey). Those rules have element specificity, so any text in this
     * dark section that only inherits its colour turns dark on dark. The
     * rules below reproduce them with the colours seen in the built page.
     */
    const HOST_PAGE_CSS =
      'h2 { color: rgb(18, 20, 20); } p { color: rgb(85, 85, 85); } a:hover { color: rgb(159, 64, 23); }';

    /** Adds the host page rules for one test and returns a function that removes them. */
    function addHostPageStyles(): () => void {
      const style = document.createElement('style');
      style.textContent = HOST_PAGE_CSS;
      document.head.appendChild(style);
      return () => style.remove();
    }

    it('keeps the heading and the summary sentence light on the dark background', () => {
      const removeStyles = addHostPageStyles();
      try {
        const { container } = renderPicker();
        const heading = container.querySelector('.size-quote-picker__heading');
        const summary = container.querySelector('.size-quote-picker__summary-text');
        if (!(heading instanceof HTMLElement) || !(summary instanceof HTMLElement)) {
          throw new Error('Heading or summary missing');
        }

        // On-panel ink (canvas `--on-panel`, #ffffff when no brand token is defined).
        expect(getComputedStyle(heading).color).toBe('rgb(255, 255, 255)');
        expect(getComputedStyle(summary).color).toBe('rgb(255, 255, 255)');
      } finally {
        removeStyles();
      }
    });

    it('keeps the phone link light on hover', async () => {
      const removeStyles = addHostPageStyles();
      try {
        renderPicker();
        const phone = screen.getByRole('link', { name: '+353 1 234 5678' });
        await page.elementLocator(phone).hover();

        // The host hover colour (the web app's `--brand-link-hover`) is about
        // 3:1 on the dark ground; the link keeps the on-panel ink instead.
        expect(getComputedStyle(phone).color).toBe('rgb(255, 255, 255)');
      } finally {
        removeStyles();
      }
    });

    it('leaves no text in the host page heading or paragraph colours', () => {
      const removeStyles = addHostPageStyles();
      try {
        const { container } = renderPicker();
        const hostColours = ['rgb(18, 20, 20)', 'rgb(85, 85, 85)'];
        const offenders = [...container.querySelectorAll('h2, p')]
          .filter((element) => hostColours.includes(getComputedStyle(element).color))
          .map((element) => element.className);

        expect(offenders).toEqual([]);
      } finally {
        removeStyles();
      }
    });
  });
});
