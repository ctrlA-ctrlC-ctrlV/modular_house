/**
 * about-sharing-image.test.ts
 *
 * Verifies that the image shown when the About page is shared exists and has
 * the size and type declared in its Open Graph metadata.
 */

import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { routesMetadata } from '../../routes-metadata';

const PUBLIC_DIR = path.resolve(import.meta.dirname, '../../../public');

describe('About page sharing image', () => {
  const seo = routesMetadata.find((route) => route.path === '/about')?.seo;

  it('exists with the declared size and type', async () => {
    const image = seo?.openGraph?.image ?? '';
    const file = await sharp(path.join(PUBLIC_DIR, new URL(image).pathname)).metadata();

    expect({ width: file.width, height: file.height, type: `image/${file.format}` }).toEqual({
      width: seo?.openGraph?.imageWidth,
      height: seo?.openGraph?.imageHeight,
      type: seo?.openGraph?.imageType,
    });
  });

  it('is the same image for Open Graph and Twitter', () => {
    expect(seo?.twitter?.image).toBe(seo?.openGraph?.image);
  });
});
