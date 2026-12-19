/**
 * BuilderChecklist Unit Tests
 * =============================================================================
 *
 * PURPOSE:
 * Validates the contract of `BuilderChecklist`: table semantics (column
 * headers, one row header per question), the plain-text format written to the
 * clipboard, the Clipboard API path, the selection fallback (used when the
 * Clipboard API is missing and when its write rejects), the 3s confirmation
 * label with its polite announcement, the `onCopy` payload, and the
 * label/value layout at phone width.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.2 New components", BuilderChecklist;
 * specs/014-info-page/implementation-script.md, section "Worklist", task T14.
 *
 * ENVIRONMENT:
 * Vitest browser mode (Playwright, Chromium). `navigator.clipboard` is
 * replaced per test with an own property on `navigator` (the real one is an
 * inherited getter), and removed again after each test so the prototype
 * getter is restored. `document.execCommand` is spied on, so no test writes
 * to the real system clipboard.
 *
 * =============================================================================
 */

import { describe, it, expect, afterEach, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render, screen, cleanup, fireEvent, act, within } from '@testing-library/react';
import {
  BuilderChecklist,
  type BuilderChecklistProps,
  type ChecklistColumnLabels,
  type ChecklistCopyResult,
  type ChecklistRow,
} from './BuilderChecklist';

/* =============================================================================
   FIXTURES
   ============================================================================= */

/** Generic rows: the component is not tied to the How We Build page. */
const ROWS: ReadonlyArray<ChecklistRow> = [
  {
    id: 'frame',
    question: 'What is the frame made of?',
    ourAnswer: 'Light gauge steel',
    whyItMatters: 'Steel does not rot.',
  },
  {
    id: 'warranty',
    question: 'What warranty do I get?',
    ourAnswer: '60 years on the frame',
    whyItMatters: 'It shows how long the structure should last.',
  },
];

const COLUMN_LABELS: ChecklistColumnLabels = {
  question: 'Ask any builder',
  ourAnswer: 'Our answer',
  whyItMatters: 'Why it matters',
};

/** Plain text expected on the clipboard for the fixture rows. */
const EXPECTED_TEXT = [
  'Questions to ask any builder',
  '',
  '1. What is the frame made of?',
  'Our answer: Light gauge steel',
  'Why it matters: Steel does not rot.',
  '',
  '2. What warranty do I get?',
  'Our answer: 60 years on the frame',
  'Why it matters: It shows how long the structure should last.',
].join('\n');

/** Signature of the `onCopy` callback, used to type the test double. */
type OnCopy = (result: ChecklistCopyResult) => void;

/** Renders the checklist with the fixture data and optional overrides. */
function renderChecklist(overrides: Partial<BuilderChecklistProps> = {}): ReturnType<typeof render> {
  return render(
    <BuilderChecklist
      kicker="Compare before you buy"
      heading="Questions to ask any builder"
      intro="These questions show what is inside the walls."
      rows={ROWS}
      columnLabels={COLUMN_LABELS}
      {...overrides}
    />,
  );
}

/** Minimal Clipboard double, typed against the part of the real interface used. */
interface ClipboardDouble {
  writeText: (text: string) => Promise<void>;
}

/** Installs a Clipboard double (or `undefined`) as an own property of `navigator`. */
function setClipboard(clipboard: ClipboardDouble | undefined): void {
  Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });
}

/**
 * Spies on `document.execCommand`, recording the selected text at the moment
 * of the call (the fallback removes its textarea right after), and returns
 * `result`.
 */
function spyOnExecCommand(result: boolean): { selections: string[]; spy: ReturnType<typeof vi.spyOn> } {
  const selections: string[] = [];
  const spy = vi.spyOn(document, 'execCommand').mockImplementation(() => {
    const active = document.activeElement;
    if (active instanceof HTMLTextAreaElement) {
      selections.push(active.value.slice(active.selectionStart, active.selectionEnd));
    }
    return result;
  });
  return { selections, spy };
}

/**
 * Focuses and clicks the copy button, as a pointer click does, and lets the
 * asynchronous copy settle.
 */
async function clickCopy(): Promise<void> {
  await act(async () => {
    const button = screen.getByRole('button');
    button.focus();
    fireEvent.click(button);
    await Promise.resolve();
  });
  /* A second flush covers the rejection path, which awaits once more. */
  await act(async () => {
    await Promise.resolve();
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, 'clipboard');
});

/* =============================================================================
   TESTS
   ============================================================================= */

describe('BuilderChecklist', () => {
  describe('structure', () => {
    it('renders the kicker, a level-2 heading and the intro', () => {
      renderChecklist();
      expect(screen.getByText('Compare before you buy')).toBeTruthy();
      expect(screen.getByRole('heading', { level: 2, name: 'Questions to ask any builder' })).toBeTruthy();
      expect(screen.getByText('These questions show what is inside the walls.')).toBeTruthy();
    });

    it('renders a table named by the heading, with three column headers in order', () => {
      renderChecklist();
      const table = screen.getByRole('table', { name: 'Questions to ask any builder' });
      const columnHeaders = within(table).getAllByRole('columnheader');
      expect(columnHeaders.map((cell) => cell.textContent)).toEqual([
        'Ask any builder',
        'Our answer',
        'Why it matters',
      ]);
      columnHeaders.forEach((cell) => expect(cell.getAttribute('scope')).toBe('col'));
    });

    it('renders one row per item with the question as a `th scope="row"`', () => {
      renderChecklist();
      const table = screen.getByRole('table');
      const rowHeaders = within(table).getAllByRole('rowheader');
      expect(rowHeaders).toHaveLength(ROWS.length);
      rowHeaders.forEach((cell, index) => {
        expect(cell.tagName).toBe('TH');
        expect(cell.getAttribute('scope')).toBe('row');
        expect(cell.textContent).toBe(ROWS[index].question);
      });
      const bodyRows = table.querySelectorAll('tbody tr');
      expect(bodyRows).toHaveLength(ROWS.length);
      bodyRows.forEach((row) => expect(row.querySelectorAll('td')).toHaveLength(2));
    });

    it('labels the copy button "Copy the Checklist" by default', () => {
      renderChecklist();
      expect(screen.getByRole('button').textContent).toBe('Copy the Checklist');
      expect(screen.getByRole('button').getAttribute('type')).toBe('button');
    });
  });

  describe('copy with the Clipboard API', () => {
    it('writes the checklist as plain text: heading, then numbered question, answer and reason', async () => {
      const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
      setClipboard({ writeText });
      renderChecklist();
      await clickCopy();
      expect(writeText).toHaveBeenCalledTimes(1);
      expect(writeText).toHaveBeenCalledWith(EXPECTED_TEXT);
    });

    it('shows and announces "Copied to clipboard" and reports `clipboard` once', async () => {
      setClipboard({ writeText: () => Promise.resolve() });
      const onCopy = vi.fn<OnCopy>();
      const { spy } = spyOnExecCommand(true);
      renderChecklist({ onCopy });
      await clickCopy();
      expect(screen.getByRole('button').textContent).toBe('Copied to clipboard');
      const status = screen.getByRole('status');
      expect(status.getAttribute('aria-live')).toBe('polite');
      expect(status.textContent).toBe('Copied to clipboard');
      expect(onCopy).toHaveBeenCalledTimes(1);
      expect(onCopy).toHaveBeenCalledWith('clipboard');
      expect(spy).not.toHaveBeenCalled();
    });

    it('keeps the status region empty before any copy', () => {
      renderChecklist();
      expect(screen.getByRole('status').textContent).toBe('');
    });
  });

  describe('copy with the selection fallback', () => {
    it('selects the same text in a hidden textarea when the Clipboard API is missing', async () => {
      setClipboard(undefined);
      const onCopy = vi.fn<OnCopy>();
      const { selections, spy } = spyOnExecCommand(true);
      renderChecklist({ onCopy });
      await clickCopy();
      expect(spy).toHaveBeenCalledWith('copy');
      expect(selections).toEqual([EXPECTED_TEXT]);
      expect(onCopy).toHaveBeenCalledTimes(1);
      expect(onCopy).toHaveBeenCalledWith('fallback');
      expect(screen.getByRole('button').textContent).toBe('Copied to clipboard');
      /* The temporary textarea is removed and focus returns to the button. */
      expect(document.querySelector('textarea')).toBeNull();
      expect(document.activeElement).toBe(screen.getByRole('button'));
    });

    it('falls back when `writeText` rejects, logging only the type of the reason', async () => {
      const reason = new DOMException('Document is not focused.', 'NotAllowedError');
      setClipboard({ writeText: () => Promise.reject(reason) });
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const onCopy = vi.fn<OnCopy>();
      const { selections } = spyOnExecCommand(true);
      renderChecklist({ onCopy });
      await clickCopy();
      expect(selections).toEqual([EXPECTED_TEXT]);
      expect(onCopy).toHaveBeenCalledWith('fallback');
      expect(warn).toHaveBeenCalledTimes(1);
      const logged = warn.mock.calls[0].map(String).join(' ');
      expect(logged).toContain('NotAllowedError');
      expect(logged).not.toContain('Document is not focused.');
      expect(warn.mock.calls[0]).not.toContain(reason);
    });

    it('logs `typeof` for a rejection reason that is not an Error', async () => {
      setClipboard({ writeText: () => Promise.reject('denied') });
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      spyOnExecCommand(true);
      renderChecklist();
      await clickCopy();
      const logged = warn.mock.calls[0].map(String).join(' ');
      expect(logged).toContain('string');
      expect(logged).not.toContain('denied');
    });

    it('keeps the default label and does not call `onCopy` when both paths fail', async () => {
      setClipboard(undefined);
      const onCopy = vi.fn<OnCopy>();
      spyOnExecCommand(false);
      renderChecklist({ onCopy });
      await clickCopy();
      expect(onCopy).not.toHaveBeenCalled();
      expect(screen.getByRole('button').textContent).toBe('Copy the Checklist');
      expect(screen.getByRole('status').textContent).toBe('');
    });
  });

  describe('confirmation timing', () => {
    it('returns to the default label after 3s', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      setClipboard({ writeText: () => Promise.resolve() });
      renderChecklist();
      await clickCopy();
      expect(screen.getByRole('button').textContent).toBe('Copied to clipboard');
      act(() => {
        vi.advanceTimersByTime(2999);
      });
      expect(screen.getByRole('button').textContent).toBe('Copied to clipboard');
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.getByRole('button').textContent).toBe('Copy the Checklist');
      expect(screen.getByRole('status').textContent).toBe('');
    });

    it('restarts the 3s window on a second copy and reports each copy', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      setClipboard({ writeText: () => Promise.resolve() });
      const onCopy = vi.fn<OnCopy>();
      renderChecklist({ onCopy });
      await clickCopy();
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      await clickCopy();
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(screen.getByRole('button').textContent).toBe('Copied to clipboard');
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(screen.getByRole('button').textContent).toBe('Copy the Checklist');
      expect(onCopy).toHaveBeenCalledTimes(2);
    });
  });

  describe('customisation', () => {
    it('uses custom button labels', async () => {
      setClipboard({ writeText: () => Promise.resolve() });
      renderChecklist({ labels: { copy: 'Copy list', copied: 'Done' } });
      expect(screen.getByRole('button').textContent).toBe('Copy list');
      await clickCopy();
      expect(screen.getByRole('button').textContent).toBe('Done');
    });

    it('applies `id` and appends `className` to the section', () => {
      const { container } = renderChecklist({ id: 'checklist', className: 'page-section' });
      const section = container.querySelector('section');
      expect(section?.id).toBe('checklist');
      expect(section?.className).toBe('builder-checklist page-section');
    });
  });

  describe('responsive layout', () => {
    it('shows a table with hidden cell labels at 1440px', async () => {
      await page.viewport(1440, 900);
      const { container } = renderChecklist();
      const firstRow = container.querySelector('tbody tr');
      const label = container.querySelector('.builder-checklist__cell-label');
      if (!firstRow || !label) {
        throw new Error('Table row or cell label missing');
      }
      expect(getComputedStyle(firstRow).display).toBe('table-row');
      expect(getComputedStyle(label).display).toBe('none');
      expect(getComputedStyle(screen.getAllByRole('columnheader')[0]).display).toBe('table-cell');
    });

    it('stacks each row into label/value pairs at 390px', async () => {
      await page.viewport(390, 844);
      const { container } = renderChecklist();
      const firstRow = container.querySelector('tbody tr');
      const cells = firstRow?.querySelectorAll('th, td');
      const labels = firstRow?.querySelectorAll('.builder-checklist__cell-label');
      const head = container.querySelector('thead');
      if (!firstRow || !cells || !labels || !head) {
        throw new Error('Table parts missing');
      }
      expect(getComputedStyle(firstRow).display).toBe('block');
      cells.forEach((cell) => expect(getComputedStyle(cell).display).toBe('block'));
      /* Cells stack: each starts below the previous one. */
      const tops = Array.from(cells).map((cell) => cell.getBoundingClientRect().top);
      expect(tops[1]).toBeGreaterThan(tops[0]);
      expect(tops[2]).toBeGreaterThan(tops[1]);
      expect(Array.from(labels).map((label) => label.textContent)).toEqual(['Our answer: ', 'Why it matters: ']);
      labels.forEach((label) => expect(getComputedStyle(label).display).not.toBe('none'));
      /* Column headers stay in the accessibility tree but take no space. */
      expect(head.getBoundingClientRect().height).toBeLessThanOrEqual(1);
    });

    /* Breakpoint edges: rows stack at 640px and below, the table holds from 641px. */
    it.each([
      { width: 640, rowDisplay: 'block' },
      { width: 641, rowDisplay: 'table-row' },
    ])('renders rows as $rowDisplay at $width px', async ({ width, rowDisplay }) => {
      await page.viewport(width, 900);
      const { container } = renderChecklist();
      const firstRow = container.querySelector('tbody tr');
      if (!firstRow) {
        throw new Error('Table row missing');
      }
      expect(getComputedStyle(firstRow).display).toBe(rowDisplay);
    });

    /* Section padding per breakpoint, from the canvas artboards (PicPageD, PicPageT, PicPageM2). */
    it.each([
      { width: 1440, padding: '120px 70px 110px' },
      { width: 834, padding: '88px 40px 72px' },
      { width: 390, padding: '64px 20px 72px' },
    ])('uses the canvas section padding at $width px', async ({ width, padding }) => {
      await page.viewport(width, 900);
      const { container } = renderChecklist();
      const section = container.querySelector('section');
      if (!section) {
        throw new Error('Section missing');
      }
      expect(getComputedStyle(section).padding).toBe(padding);
    });

    it('keeps the copy button at least 44px tall', async () => {
      await page.viewport(390, 844);
      renderChecklist();
      expect(screen.getByRole('button').getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    });
  });
});
