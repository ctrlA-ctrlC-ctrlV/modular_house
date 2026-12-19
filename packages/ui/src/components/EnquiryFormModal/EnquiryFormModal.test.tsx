/**
 * EnquiryFormModal Unit Tests
 * =============================================================================
 *
 * PURPOSE:
 * Validates the optional `initialValues` prop, which lets a page open the
 * quick enquiry form with "Preferred Room Size" already filled in (the
 * /how-we-build size picker), and guards the behaviour of existing callers
 * (/garden-rooms and /house-extensions), which do not pass the prop.
 *
 * CASES:
 * - Without `initialValues`, the room size field is empty on open.
 * - With `initialValues`, the field shows the value on open.
 * - Closing and reopening with a different value shows the new value.
 * - The field stays editable, and the submitted payload carries the value
 *   the visitor leaves in the field.
 * - A parent re-render while the modal is open does not overwrite an edit.
 *
 * SOURCES:
 * specs/014-info-page/implementation-script.md, section "Decisions already
 * made", item 7, and section "Worklist", task T05B.
 *
 * ENVIRONMENT:
 * Vitest browser mode (Playwright, Chromium), as configured in
 * packages/ui/vite.config.ts.
 *
 * =============================================================================
 */

import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { EnquiryFormModal, type EnquiryFormData } from './EnquiryFormModal';

/** Label text of the room size field, used to locate the input. */
const ROOM_SIZE_LABEL = /Preferred Room Size/;

/** Returns the room size input, asserting that it is an input element. */
function getRoomSizeInput(): HTMLInputElement {
  const element = screen.getByLabelText(ROOM_SIZE_LABEL);
  if (!(element instanceof HTMLInputElement)) {
    throw new Error('The room size field is not an input element');
  }
  return element;
}

/** No-op close handler for cases that never close the modal. */
const noop = (): void => undefined;

describe('EnquiryFormModal initialValues', () => {
  afterEach(() => {
    cleanup();
  });

  it('opens with an empty room size when no initial values are given', () => {
    render(<EnquiryFormModal isOpen onClose={noop} />);

    expect(getRoomSizeInput().value).toBe('');
  });

  it('opens with the given room size', async () => {
    render(
      <EnquiryFormModal isOpen onClose={noop} initialValues={{ roomSize: 'The Compact (15m\u00b2)' }} />,
    );

    await waitFor(() => expect(getRoomSizeInput().value).toBe('The Compact (15m\u00b2)'));
  });

  it('shows the new room size when closed and reopened with a different value', async () => {
    const { rerender } = render(
      <EnquiryFormModal isOpen onClose={noop} initialValues={{ roomSize: 'The Compact (15m\u00b2)' }} />,
    );
    await waitFor(() => expect(getRoomSizeInput().value).toBe('The Compact (15m\u00b2)'));

    rerender(
      <EnquiryFormModal isOpen={false} onClose={noop} initialValues={{ roomSize: 'The Compact (15m\u00b2)' }} />,
    );
    rerender(
      <EnquiryFormModal isOpen onClose={noop} initialValues={{ roomSize: 'The Grand (45m\u00b2)' }} />,
    );

    await waitFor(() => expect(getRoomSizeInput().value).toBe('The Grand (45m\u00b2)'));
  });

  it('keeps an edit when the parent re-renders while the modal is open', async () => {
    const { rerender } = render(
      <EnquiryFormModal isOpen onClose={noop} initialValues={{ roomSize: 'The Studio (25m\u00b2)' }} />,
    );
    await waitFor(() => expect(getRoomSizeInput().value).toBe('The Studio (25m\u00b2)'));

    fireEvent.change(getRoomSizeInput(), { target: { value: 'About 30m\u00b2' } });
    // A new object with the same content, as a parent re-render would pass.
    rerender(
      <EnquiryFormModal isOpen onClose={noop} initialValues={{ roomSize: 'The Studio (25m\u00b2)' }} />,
    );

    expect(getRoomSizeInput().value).toBe('About 30m\u00b2');
  });

  it('submits the room size the visitor leaves in the field', async () => {
    const onSubmit = vi.fn<(data: EnquiryFormData) => Promise<void>>().mockResolvedValue(undefined);
    render(
      <EnquiryFormModal
        isOpen
        onClose={noop}
        onSubmit={onSubmit}
        initialValues={{ roomSize: 'The Studio (25m\u00b2)' }}
      />,
    );
    await waitFor(() => expect(getRoomSizeInput().value).toBe('The Studio (25m\u00b2)'));

    fireEvent.change(getRoomSizeInput(), { target: { value: 'The Living (32m\u00b2)' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Quick enquiry form' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].roomSize).toBe('The Living (32m\u00b2)');
  });
});
