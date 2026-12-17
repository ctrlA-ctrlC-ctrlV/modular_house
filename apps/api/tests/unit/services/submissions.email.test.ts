/**
 * submissions.email.test.ts
 * =============================================================================
 *
 * Unit tests for the internal notification email composed by
 * `SubmissionsService.sendInternalNotification`.
 *
 * The mailer is replaced with a mock, so no SMTP connection is opened and no
 * email is sent. The assertions inspect the subject, bodies and attachments
 * handed to the mailer. Floor plan assets are read from the real asset
 * directory, which proves that the mapped files exist.
 *
 * =============================================================================
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Submission } from '@prisma/client';
import type { EmailAttachment } from '../../../src/services/mailer.js';
import type { SubmissionPayload } from '../../../src/types/submission.js';

/** Hoisted so the mock exists before the service module is evaluated. */
const { sendInternalNotification } = vi.hoisted(() => ({
  sendInternalNotification: vi.fn(),
}));

vi.mock('../../../src/services/mailer.js', () => ({
  mailer: {
    ensureReady: vi.fn().mockResolvedValue(true),
    sendInternalNotification,
    sendCustomerConfirmation: vi.fn(),
  },
}));

import { SubmissionsService } from '../../../src/services/submissions.js';

/** Contact fields shared by every submission built in this suite. */
const BASE_PAYLOAD: SubmissionPayload = {
  firstName: 'Aoife',
  email: 'aoife@example.com',
  phone: '+353 1 234 5678',
  consent: true,
};

/**
 * Builds a stored submission record around the supplied payload fields.
 *
 * @param payload - Fields merged over the shared contact details.
 * @param sourcePageSlug - Origin page stored on the submission record.
 */
function buildSubmission(
  payload: Partial<SubmissionPayload>,
  sourcePageSlug = 'contact',
): Submission {
  return {
    id: 'submission-1',
    payload: { ...BASE_PAYLOAD, ...payload },
    sourcePageSlug,
    consentFlag: true,
    consentText: 'Consent text',
    ipHash: 'hash',
    userAgent: 'vitest',
    emailLog: null,
    createdAt: new Date('2026-01-15T10:00:00.000Z'),
  };
}

/** Sends the notification and returns the content passed to the mailer. */
async function captureInternalEmail(submission: Submission): Promise<{
  text: string;
  html: string;
  attachments: EmailAttachment[];
}> {
  const result = await SubmissionsService.sendInternalNotification(submission, 'Q2610001');
  expect(result.status).toBe('success');
  expect(sendInternalNotification).toHaveBeenCalledTimes(1);

  const [, text, html, attachments] = sendInternalNotification.mock.calls[0];
  return { text, html, attachments: attachments ?? [] };
}

beforeEach(() => {
  sendInternalNotification.mockReset();
  sendInternalNotification.mockResolvedValue({
    success: true,
    attempt: 1,
    timestamp: new Date('2026-01-15T10:00:01.000Z'),
    messageId: 'message-1',
  });
});

describe('configurator quote email', () => {
  it('describes The Living 32 with its name, size, add-on prices and floor plan', async () => {
    const { html, attachments } = await captureInternalEmail(
      buildSubmission({
        sourcePage: 'configurator',
        configuratorProductSlug: 'living-32',
        configuratorAddons: 'triple-glazing,sauna-room',
        configuratorTotalCents: 8_332_000,
      }, 'configurator'),
    );

    expect(html).toContain('The Living');
    expect(html).toContain('8.0m \u00D7 4.0m');
    expect(html).toContain('32 m&sup2;');
    expect(html).toContain('Triple Glazing Upgrade');
    expect(html).toContain('1,500.00');
    expect(html).toContain('Sauna Room');
    expect(html).toContain('6,500.00');
    expect(attachments.map((attachment) => attachment.filename)).toEqual(['8m-x-4m-bedroom.svg']);
  });

  it.each(['compact-15', 'studio-25', 'living-32', 'grand-45'])(
    'shows the Sauna Room add-on by name and price for %s',
    async (productSlug) => {
      const { html } = await captureInternalEmail(
        buildSubmission({
          sourcePage: 'configurator',
          configuratorProductSlug: productSlug,
          configuratorAddons: 'sauna-room',
        }, 'configurator'),
      );

      expect(html).toContain('Sauna Room');
      expect(html).toContain('6,500.00');
    },
  );

  it.each([
    ['9x5', '9m-x-5m-2-bedroom.svg'],
    ['7.5x6', '7-5m-x-6m-2-bedroom.svg'],
  ])('attaches the floor plan shown on the site for The Grand %s', async (variantSlug, fileName) => {
    const { attachments } = await captureInternalEmail(
      buildSubmission({
        sourcePage: 'configurator',
        configuratorProductSlug: 'grand-45',
        configuratorFloorPlan: variantSlug,
      }, 'configurator'),
    );

    expect(attachments.map((attachment) => attachment.filename)).toEqual([fileName]);
  });
});
