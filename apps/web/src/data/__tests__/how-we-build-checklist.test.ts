/**
 * How We Build -- Builder Checklist Data Tests
 * =============================================================================
 *
 * PURPOSE:
 * Integrity checks for `BUILDER_CHECKLIST`, the nine "Questions to ask any
 * builder" rows shown on /how-we-build and used to generate the page's
 * FAQPage schema. The rows must be complete, uniquely identified and free of
 * placeholder text, and must match the design copy word for word.
 *
 * SOURCES:
 * - specs/014-info-page/plan.md, section "1. Data Model" (BUILDER_CHECKLIST)
 *   and section "4. Page and Routing" (FAQPage built from the checklist).
 * - specs/014-info-page/implementation-script.md, section "Worklist", task T03.
 * - specs/014-info-page/design/canvas/content.js, `checklist` array. The file
 *   is read as text with `fs` (design files are reference material and are
 *   never imported by application code or tests).
 *
 * =============================================================================
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUILDER_CHECKLIST } from '../how-we-build-checklist';
import type { BuilderChecklistRow } from '../../types/how-we-build';

/** Directory of this test file, so the path below does not depend on the working directory. */
const TEST_DIR = dirname(fileURLToPath(import.meta.url));

/** Absolute path of the canvas copy export (apps/web/src/data/__tests__ -> repository root). */
const CONTENT_JS_PATH = resolve(
  TEST_DIR,
  '../../../../../specs/014-info-page/design/canvas/content.js',
);

/** Text fields of a row, checked for emptiness and placeholder text. */
const TEXT_FIELDS: ReadonlyArray<keyof BuilderChecklistRow> = [
  'id',
  'question',
  'ourAnswer',
  'whyItMatters',
];

/** Strings that indicate unfinished copy. */
const PLACEHOLDER_PATTERN = /\b(TODO|TBD|Lorem|ipsum|placeholder)\b/i;

/** Slug shape for row ids: lower-case words joined by single hyphens. */
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Type guard for the canvas checklist: an array of three-string tuples.
 * The parsed JSON is external input and is narrowed before use.
 */
function isChecklistTuples(value: unknown): value is ReadonlyArray<readonly [string, string, string]> {
  return (
    Array.isArray(value) &&
    value.every(
      (row: unknown) =>
        Array.isArray(row) && row.length === 3 && row.every((cell: unknown) => typeof cell === 'string'),
    )
  );
}

/**
 * Extracts the `checklist` array from content.js. The file assigns a JSON
 * object literal to `window.HWB_CONTENT`; the array is located by its key and
 * parsed as JSON, so no script from the design folder is executed.
 */
function readCanvasChecklist(): ReadonlyArray<readonly [string, string, string]> {
  const source = readFileSync(CONTENT_JS_PATH, 'utf-8');
  // The array closes on a line holding one space of indent followed by `]`,
  // which is how content.js indents its top-level keys.
  const match = /"checklist":\s*(\[[\s\S]*?\n \])/.exec(source);
  if (!match) {
    throw new Error('The "checklist" array was not found in content.js');
  }
  const parsed: unknown = JSON.parse(match[1]);
  if (!isChecklistTuples(parsed)) {
    throw new Error('The "checklist" array in content.js is not a list of three-string rows');
  }
  return parsed;
}

describe('BUILDER_CHECKLIST', () => {
  it('has nine rows', () => {
    expect(BUILDER_CHECKLIST).toHaveLength(9);
  });

  it('gives every row a unique slug id', () => {
    const ids = BUILDER_CHECKLIST.map((row) => row.id);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(id).toMatch(SLUG_PATTERN));
  });

  it('has no empty field and no placeholder text', () => {
    BUILDER_CHECKLIST.forEach((row) => {
      TEXT_FIELDS.forEach((field) => {
        expect(row[field].trim(), `${row.id}.${field}`).not.toBe('');
        expect(row[field], `${row.id}.${field}`).not.toMatch(PLACEHOLDER_PATTERN);
      });
    });
  });

  it('copies question, answer and reason word for word from the canvas, in order', () => {
    const canvasRows = readCanvasChecklist();
    expect(BUILDER_CHECKLIST.map((row) => [row.question, row.ourAnswer, row.whyItMatters])).toEqual(
      canvasRows.map((row) => [...row]),
    );
  });
});
