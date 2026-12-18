/**
 * BuilderChecklist Component
 * =============================================================================
 *
 * PURPOSE:
 * A comparison checklist section: a heading, an intro, a "Copy the Checklist"
 * button and a three-column table of questions, the publisher's answers and
 * why each answer matters. Buyers copy the questions to put them to other
 * suppliers. Generic enough for any comparison checklist; the How We Build
 * page supplies its own rows and copy.
 *
 * LAYOUT:
 * <section aria-labelledby="<heading id>">
 *   [kicker] h2 heading, intro, copy button, polite status region
 *   <table aria-labelledby="<heading id>">
 *     thead: three column headers (scope="col")
 *     tbody: per row, th scope="row" (question), td (answer), td (reason)
 * At 640px and below each row stacks into "<n>. <question>", then
 * "<answer label>: <answer>" and "<reason label>: <reason>". The table keeps
 * its markup; only CSS changes, and the column headers become visually hidden
 * (specs/014-info-page/design/canvas/PicPageM2.dc.html).
 *
 * ARCHITECTURE:
 * - Data through props: rows, column labels and copy. No page data is
 *   imported.
 * - Copying is delegated to `copyPlainText` (Clipboard API first, then a
 *   selection fallback). The component owns only the 3s confirmation state.
 * - Analytics are injected: `onCopy` receives the path that copied the text
 *   (specs/014-info-page/plan.md, section "Design Principles", item 1).
 * - The confirmation is shown on the button and announced once through a
 *   visually hidden `role="status"` region, which is polite by default.
 * - BEM classes with the `builder-checklist` prefix.
 *
 * EXTENSION POINTS:
 * - `labels` replaces the button texts; `kicker`, `id` and `className` adapt
 *   the section to other pages.
 * - `formatChecklistText` (builder-checklist.utils.ts) defines the copied
 *   format in one place.
 *
 * SOURCES:
 * specs/014-info-page/plan.md, section "3.2 New components", BuilderChecklist,
 * and section "3.4 Responsive layout"; specs/014-info-page/design/README.md,
 * section "Page copy outside `content.js`", Checklist;
 * specs/014-info-page/implementation-script.md, section "Worklist", task T14.
 *
 * =============================================================================
 */

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  copyPlainText,
  formatChecklistText,
  type ChecklistColumnLabels,
  type ChecklistCopyResult,
  type ChecklistRow,
} from './builder-checklist.utils';
import './BuilderChecklist.css';

export type { ChecklistColumnLabels, ChecklistCopyResult, ChecklistRow } from './builder-checklist.utils';

/* =============================================================================
   SECTION 1: TYPE DEFINITIONS
   ============================================================================= */

/** Texts of the copy button. */
export interface BuilderChecklistLabels {
  /** Button text before copying. */
  copy: string;
  /** Button text and announcement after a successful copy. */
  copied: string;
}

/**
 * Button texts used by the How We Build page (specs/014-info-page/design/README.md,
 * section "Page copy outside `content.js`", Checklist).
 */
export const DEFAULT_BUILDER_CHECKLIST_LABELS: Readonly<BuilderChecklistLabels> = {
  copy: 'Copy the Checklist',
  copied: 'Copied to clipboard',
};

/** Duration, in milliseconds, for which the confirmation label is shown. */
export const BUILDER_CHECKLIST_CONFIRMATION_MS = 3000;

/** Props of the BuilderChecklist component. */
export interface BuilderChecklistProps {
  /** Section heading, rendered as an `h2`; also names the table and starts the copied text. */
  heading: string;
  /** Introductory paragraph under the heading. */
  intro: string;
  /** Checklist rows, in display order. */
  rows: ReadonlyArray<ChecklistRow>;
  /** Column headings; the answer and reason labels also prefix lines in the copied text and on phones. */
  columnLabels: Readonly<ChecklistColumnLabels>;
  /**
   * Called after each successful copy with the path that copied the text.
   * Not called when neither path could copy.
   * @default undefined
   */
  onCopy?: (result: ChecklistCopyResult) => void;
  /**
   * Short line above the heading.
   * @default undefined (no kicker rendered)
   */
  kicker?: string;
  /**
   * Texts of the copy button.
   * @default DEFAULT_BUILDER_CHECKLIST_LABELS
   */
  labels?: Readonly<BuilderChecklistLabels>;
  /**
   * `id` of the section element, for in-page links.
   * @default undefined
   */
  id?: string;
  /**
   * Optional class name appended to the root element.
   * @default undefined
   */
  className?: string;
}

/* =============================================================================
   SECTION 2: COMPONENT IMPLEMENTATION
   ============================================================================= */

/**
 * BuilderChecklist
 *
 * @param props - Configuration conforming to BuilderChecklistProps.
 * @returns A `<section>` holding the checklist table and its copy button.
 */
export const BuilderChecklist: React.FC<BuilderChecklistProps> = ({
  heading,
  intro,
  rows,
  columnLabels,
  onCopy,
  kicker,
  labels = DEFAULT_BUILDER_CHECKLIST_LABELS,
  id,
  className,
}) => {
  const headingId = `${useId()}-heading`;
  const [isCopied, setIsCopied] = useState(false);

  /** Pending timer that restores the default label; replaced on every copy. */
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Guards state updates after an asynchronous copy settles on an unmounted component. */
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (resetTimerRef.current !== null) {
        clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  /* The copied text is derived from props, so it always matches the visible table. */
  const plainText = useMemo(() => formatChecklistText(heading, rows, columnLabels), [heading, rows, columnLabels]);

  const handleCopy = useCallback(async (): Promise<void> => {
    const outcome = await copyPlainText(plainText);
    if (!isMountedRef.current || outcome === 'failed') {
      return;
    }
    /* Each copy restarts the confirmation window. */
    if (resetTimerRef.current !== null) {
      clearTimeout(resetTimerRef.current);
    }
    setIsCopied(true);
    resetTimerRef.current = setTimeout(() => {
      resetTimerRef.current = null;
      setIsCopied(false);
    }, BUILDER_CHECKLIST_CONFIRMATION_MS);
    onCopy?.(outcome);
  }, [plainText, onCopy]);

  const rootClassName = ['builder-checklist', className ?? ''].filter(Boolean).join(' ');

  return (
    <section id={id} className={rootClassName} aria-labelledby={headingId}>
      <div className="builder-checklist__inner">
        {kicker && <p className="builder-checklist__kicker">{kicker}</p>}
        <h2 id={headingId} className="builder-checklist__heading">
          {heading}
        </h2>
        <p className="builder-checklist__intro">{intro}</p>

        <button
          type="button"
          className={['builder-checklist__copy', isCopied ? 'builder-checklist__copy--copied' : '']
            .filter(Boolean)
            .join(' ')}
          onClick={() => {
            void handleCopy();
          }}
        >
          {isCopied ? labels.copied : labels.copy}
        </button>
        {/* Visually hidden; announces the confirmation once, politely. Empty when idle. */}
        <span className="builder-checklist__status" role="status" aria-live="polite">
          {isCopied ? labels.copied : ''}
        </span>

        <table className="builder-checklist__table" aria-labelledby={headingId}>
          <thead className="builder-checklist__head">
            <tr>
              <th scope="col" className="builder-checklist__column builder-checklist__column--question">
                {columnLabels.question}
              </th>
              <th scope="col" className="builder-checklist__column builder-checklist__column--answer">
                {columnLabels.ourAnswer}
              </th>
              <th scope="col" className="builder-checklist__column builder-checklist__column--reason">
                {columnLabels.whyItMatters}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="builder-checklist__row">
                <th scope="row" className="builder-checklist__question">
                  {row.question}
                </th>
                <td className="builder-checklist__answer">
                  {/* Shown only at phone width, where the column headers are hidden. */}
                  <span className="builder-checklist__cell-label">{`${columnLabels.ourAnswer}: `}</span>
                  {row.ourAnswer}
                </td>
                <td className="builder-checklist__reason">
                  <span className="builder-checklist__cell-label">{`${columnLabels.whyItMatters}: `}</span>
                  {row.whyItMatters}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
