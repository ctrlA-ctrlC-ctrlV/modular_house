/**
 * house-extension-data.test.ts
 *
 * Verifies that the phone link on the house extensions page dials the number
 * published in the organisation details for search engines.
 */

import { describe, expect, it } from 'vitest';
import { routesMetadata } from '../../routes-metadata';
import { FOOTER_CTA_ACTIONS } from '../house-extension-data';

describe('house extension phone link', () => {
  it('dials the published company number', () => {
    const phoneLink = FOOTER_CTA_ACTIONS.find((action) => action.label === 'Call Us Today');

    expect(phoneLink?.href).toBe('tel:+353830280000');
    expect(JSON.stringify(routesMetadata)).toContain('"telephone":"+353830280000"');
  });
});
