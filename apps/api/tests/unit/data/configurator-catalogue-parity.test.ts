/**
 * configurator-catalogue-parity.test.ts
 * =============================================================================
 *
 * Guards the API copies of the configurator catalogue against drift from the
 * site catalogue in `apps/web/src/data/configurator-products.ts`, which is the
 * source of truth.
 *
 * The site records are projected into the exact shape of the API tables and
 * compared for full equality. An entry that is added, removed, renamed or
 * repriced on one side only therefore fails the suite, in either direction.
 *
 * LOCATION:
 * The suite lives in the API workspace because the web image is built from
 * `apps/web` alone and type-checks every file under `apps/web/src`. A test
 * there that imported API code would break the production build.
 *
 * =============================================================================
 */

import { existsSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { CONFIGURATOR_PRODUCT_LOOKUP } from '../../../src/data/configurator-products.js';
import { FLOOR_PLAN_ASSETS } from '../../../src/data/configurator-floor-plans.js';

/** Floor plan image fields shared by site products and their variants. */
interface SiteFloorPlanImages {
  readonly floorPlanImagePath?: string;
  readonly floorPlanImagesByLayout?: Readonly<Record<string, string>>;
}

/** Subset of the site product record that the API tables mirror. */
interface SiteProduct extends SiteFloorPlanImages {
  readonly slug: string;
  readonly name: string;
  readonly dimensionsDisplay: string;
  readonly dimensions: { readonly areaM2: number };
  readonly addons: ReadonlyArray<{
    readonly slug: string;
    readonly name: string;
    readonly priceCentsInclVat: number;
  }>;
  readonly floorPlanVariants?: ReadonlyArray<SiteFloorPlanImages & { readonly slug: string }>;
}

const WEB_ROOT = path.resolve(import.meta.dirname, '../../../../web');
const FLOOR_PLAN_DIR = path.join(WEB_ROOT, 'public/resource/floorplan');

/**
 * Loads the site catalogue at run time. The computed specifier keeps the web
 * sources out of the API TypeScript program, whose module resolution and root
 * directory settings differ from those of the web workspace.
 */
async function loadSiteProducts(): Promise<ReadonlyArray<SiteProduct>> {
  const modulePath = path.join(WEB_ROOT, 'src/data/configurator-products.ts');
  const siteModule = (await import(/* @vite-ignore */ modulePath)) as {
    CONFIGURATOR_PRODUCTS: ReadonlyArray<SiteProduct>;
  };
  return siteModule.CONFIGURATOR_PRODUCTS;
}

/** Projects site image paths into the filename mapping used by the API. */
function toFloorPlanFiles(images: SiteFloorPlanImages) {
  return {
    defaultFile: images.floorPlanImagePath && path.posix.basename(images.floorPlanImagePath),
    byLayout: images.floorPlanImagesByLayout && Object.fromEntries(
      Object.entries(images.floorPlanImagesByLayout)
        .map(([layoutSlug, imagePath]) => [layoutSlug, path.posix.basename(imagePath)]),
    ),
  };
}

describe('configurator catalogue parity with the site', () => {
  let siteProducts: ReadonlyArray<SiteProduct>;

  beforeAll(async () => {
    siteProducts = await loadSiteProducts();
  });

  it('loads a non-empty site catalogue', () => {
    expect(siteProducts.length).toBeGreaterThan(0);
  });

  it('matches product slugs, names, sizes, add-ons and add-on prices', () => {
    const expected = Object.fromEntries(
      siteProducts.map((product) => [product.slug, {
        name: product.name,
        dimensions: product.dimensionsDisplay,
        area: String(product.dimensions.areaM2),
        addons: Object.fromEntries(
          product.addons.map((addon) => [
            addon.slug,
            { name: addon.name, priceCents: addon.priceCentsInclVat },
          ]),
        ),
      }]),
    );

    expect(CONFIGURATOR_PRODUCT_LOOKUP).toEqual(expected);
  });

  it('matches floor plan variants, layouts and files', () => {
    const expected = Object.fromEntries(
      siteProducts.map((product) => [product.slug, {
        ...toFloorPlanFiles(product),
        variants: product.floorPlanVariants && Object.fromEntries(
          product.floorPlanVariants.map((variant) => [variant.slug, toFloorPlanFiles(variant)]),
        ),
      }]),
    );

    expect(FLOOR_PLAN_ASSETS).toEqual(expected);
  });

  it('maps only to floor plan files that exist', () => {
    const fileNames = Object.values(FLOOR_PLAN_ASSETS)
      .flatMap((product) => [product, ...Object.values(product.variants ?? {})])
      .flatMap((entry) => [entry.defaultFile, ...Object.values(entry.byLayout ?? {})])
      .filter((fileName): fileName is string => fileName !== undefined);

    const missing = fileNames.filter((fileName) => !existsSync(path.join(FLOOR_PLAN_DIR, fileName)));

    expect(fileNames.length).toBeGreaterThan(0);
    expect(missing).toEqual([]);
  });
});
