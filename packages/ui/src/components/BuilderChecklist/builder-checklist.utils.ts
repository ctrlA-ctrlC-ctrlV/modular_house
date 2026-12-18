/**
 * BuilderChecklist Utilities
 * =============================================================================
 *
 * PURPOSE:
 * Pure and browser-side helpers behind the "Copy the Checklist" button:
 * formatting the checklist as plain text, and writing text to the system
 * clipboard with the Clipboard API or, when that is unavailable or refused,
 * with a selection-based fallback.
 *
 * ARCHITECTURE:
 * - `formatChecklistText` is pure, so the copied format is defined in one
 *   place and can be reused (for example by a print or email action).
 * - `copyPlainText` never throws. It resolves to the path that succeeded, or
 *   to 'failed' when neither path could copy, so the caller decides how to
 *   present each outcome.
 * - The Clipboard API's rejection reason is external input of unknown shape.
 *   It is caught as `unknown` and only its type is logged
 *   (specs/014-info-page/implementation-script.md, section "Typing rules").
 *
 * EXTENSION POINTS:
 * - `CopyEnvironment` lets callers and tests supply the clipboard and the
 *   document, so another copy strategy can be added without changing the
 *   component.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.2 New components", BuilderChecklist;
 * specs/014-info-page/implementation-script.md, section "Worklist", task T14.
 *
 * =============================================================================
 */

/* =============================================================================
   SECTION 1: TYPE DEFINITIONS
   ============================================================================= */

/**
 * One row of a comparison checklist. Structurally identical to
 * `BuilderChecklistRow` in apps/web/src/types/how-we-build.ts, so the page's
 * data is accepted without conversion.
 */
export interface ChecklistRow {
  /** Stable identifier, unique within the checklist; used as the React key. */
  id: string;
  /** Question a buyer can put to any supplier (first column, row header). */
  question: string;
  /** The publisher's own answer (second column). */
  ourAnswer: string;
  /** Why the answer matters to the buyer (third column). */
  whyItMatters: string;
}

/** Column headings of the checklist table, also used as labels in the copied text and on phones. */
export interface ChecklistColumnLabels {
  /** Heading of the question column, e.g. 'Ask any builder'. */
  question: string;
  /** Heading of the answer column, e.g. 'Our answer'. */
  ourAnswer: string;
  /** Heading of the reason column, e.g. 'Why it matters'. */
  whyItMatters: string;
}

/** Path by which the text reached the clipboard; the payload of `onCopy`. */
export type ChecklistCopyResult = 'clipboard' | 'fallback';

/** Result of one copy attempt: the successful path, or 'failed' when neither path copied. */
export type ChecklistCopyOutcome = ChecklistCopyResult | 'failed';

/** The subset of the asynchronous Clipboard API used by `copyPlainText`. */
export interface PlainTextClipboard {
  /** Writes plain text to the system clipboard; may reject (permission, focus). */
  writeText: (text: string) => Promise<void>;
}

/** Browser objects used by `copyPlainText`; injectable for tests and non-window hosts. */
export interface CopyEnvironment {
  /** Asynchronous clipboard, or undefined where the API is missing (insecure context, old browser). */
  clipboard: PlainTextClipboard | undefined;
  /** Document that hosts the fallback textarea. */
  document: Document;
}

/* =============================================================================
   SECTION 2: TEXT FORMAT
   ============================================================================= */

/**
 * Formats a checklist as plain text: the heading, a blank line, then one block
 * per row separated by blank lines, each block reading
 * "<n>. <question>", "<answer label>: <answer>", "<reason label>: <reason>".
 * The same numbering and labels appear in the phone layout.
 *
 * @param heading - Section heading, written as the first line.
 * @param rows - Checklist rows, in display order.
 * @param columnLabels - Labels prefixed to the answer and reason lines.
 * @returns The checklist as plain text, without a trailing newline.
 */
export function formatChecklistText(
  heading: string,
  rows: ReadonlyArray<ChecklistRow>,
  columnLabels: Readonly<ChecklistColumnLabels>,
): string {
  const blocks = rows.map((row, index) =>
    [
      `${index + 1}. ${row.question}`,
      `${columnLabels.ourAnswer}: ${row.ourAnswer}`,
      `${columnLabels.whyItMatters}: ${row.whyItMatters}`,
    ].join('\n'),
  );
  return [heading, ...blocks].join('\n\n');
}

/* =============================================================================
   SECTION 3: CLIPBOARD
   ============================================================================= */

/**
 * Describes a rejection reason by its type only: the error name for `Error`
 * and `DOMException` instances (e.g. 'NotAllowedError'), otherwise the
 * `typeof` result. The message and any other property are never read, since
 * the reason is untrusted external input.
 */
export function describeErrorType(reason: unknown): string {
  if (reason instanceof Error || reason instanceof DOMException) {
    return reason.name;
  }
  return typeof reason;
}

/**
 * Returns the browser's copy environment, or null outside a browser
 * (prerender, server rendering). The Clipboard API is reported as missing
 * when `navigator.clipboard` or its `writeText` method is absent.
 */
export function getBrowserCopyEnvironment(): CopyEnvironment | null {
  if (typeof document === 'undefined') {
    return null;
  }
  /* `navigator.clipboard` is typed as always present but is undefined in insecure contexts. */
  const clipboard: PlainTextClipboard | undefined =
    typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function'
      ? navigator.clipboard
      : undefined;
  return { clipboard, document };
}

/**
 * Copies text by selecting it in a temporary, visually hidden textarea and
 * running the legacy `copy` command. Focus returns to the element that held
 * it, so keyboard users stay on the copy button.
 *
 * @returns True when the browser reports that the copy succeeded.
 */
function copyWithSelection(text: string, doc: Document): boolean {
  if (!doc.body || typeof doc.execCommand !== 'function') {
    return false;
  }

  const previousFocus = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
  const textarea = doc.createElement('textarea');
  textarea.value = text;
  /* Read-only prevents the on-screen keyboard from opening on touch devices. */
  textarea.setAttribute('readonly', '');
  textarea.setAttribute('aria-hidden', 'true');
  textarea.tabIndex = -1;
  /* Kept in the viewport (fixed, transparent, 1px) so selecting it does not scroll the page. */
  Object.assign(textarea.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '1px',
    height: '1px',
    padding: '0',
    border: '0',
    opacity: '0',
    pointerEvents: 'none',
  });

  doc.body.appendChild(textarea);
  let copied = false;
  try {
    textarea.focus({ preventScroll: true });
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    /* `execCommand` is deprecated but remains the only synchronous copy path where the Clipboard API is absent. */
    copied = doc.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    textarea.remove();
    previousFocus?.focus({ preventScroll: true });
  }
  return copied;
}

/**
 * Writes plain text to the clipboard. The Clipboard API is tried first; when
 * it is missing or its promise rejects, the selection fallback is used.
 *
 * @param text - Text to copy.
 * @param environment - Clipboard and document to use; defaults to the browser's.
 * @returns The path that copied the text, or 'failed'. Never rejects.
 */
export async function copyPlainText(
  text: string,
  environment: CopyEnvironment | null = getBrowserCopyEnvironment(),
): Promise<ChecklistCopyOutcome> {
  if (environment === null) {
    return 'failed';
  }

  if (environment.clipboard) {
    try {
      await environment.clipboard.writeText(text);
      return 'clipboard';
    } catch (reason: unknown) {
      console.warn(`Clipboard API write was refused (${describeErrorType(reason)}); using the selection fallback.`);
    }
  }

  return copyWithSelection(text, environment.document) ? 'fallback' : 'failed';
}
