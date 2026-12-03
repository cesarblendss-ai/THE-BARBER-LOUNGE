import { promises as fs } from "fs";
import path from "path";

import {
  formatMoney,
  getShopifyProduct,
  isShopifyConfigured,
  listShopifyProducts,
  type ShopifyProductCard,
  type ShopifyProductDetail,
} from "@/lib/shopify";

export type MerchCatalogProduct = {
  id: string;
  handle: string;
  title: string;
  description: string;
  priceCents: number;
  compareAtCents: number | null;
  image: string;
  available: boolean;
  tags: string[];
  shopifyHandle?: string;
  checkoutUrl?: string;
};

export type MerchCatalogFile = {
  dropTitle: string;
  dropSubtitle: string;
  dropLive: boolean;
  products: MerchCatalogProduct[];
};

export type MerchProductView = {
  id: string;
  handle: string;
  title: string;
  description: string;
  priceLabel: string;
  compareAtLabel: string | null;
  image: string | null;
  available: boolean;
  tags: string[];
  source: "shopify" | "catalog";
  variantId: string | null;
  checkoutUrl: string | null;
  shopifyHandle: string | null;
};

const CATALOG_PATH = path.join(process.cwd(), "data", "merch-products.json");

const DEFAULT_CATALOG: MerchCatalogFile = {
  dropTitle: "Lounge Drop",
  dropSubtitle: "Hoodies and shop gear — limited run.",
  dropLive: true,
  products: [],
};

export async function readMerchCatalog(): Promise<MerchCatalogFile> {
  try {
    const raw = await fs.readFile(CATALOG_PATH, "utf8");
    const parsed = JSON.parse(raw) as MerchCatalogFile;
    return {
      dropTitle: parsed.dropTitle || DEFAULT_CATALOG.dropTitle,
      dropSubtitle: parsed.dropSubtitle || DEFAULT_CATALOG.dropSubtitle,
      dropLive: parsed.dropLive !== false,
      products: Array.isArray(parsed.products) ? parsed.products : [],
    };
  } catch {
    return DEFAULT_CATALOG;
  }
}

function centsToLabel(cents: number): string {
  return formatMoney({
    amount: (cents / 100).toFixed(2),
    currencyCode: "USD",
  });
}

function fromCatalog(product: MerchCatalogProduct): MerchProductView {
  return {
    id: product.id,
    handle: product.handle,
    title: product.title,
    description: product.description,
    priceLabel: centsToLabel(product.priceCents),
    compareAtLabel:
      product.compareAtCents != null ? centsToLabel(product.compareAtCents) : null,
    image: product.image || null,
    available: product.available !== false,
    tags: product.tags ?? [],
    source: "catalog",
    variantId: null,
    checkoutUrl: product.checkoutUrl?.trim() || null,
    shopifyHandle: product.shopifyHandle?.trim() || null,
  };
}

function fromShopify(product: ShopifyProductCard): MerchProductView {
  return {
    id: product.id,
    handle: product.handle,
    title: product.title,
    description: product.description,
    priceLabel: formatMoney(product.price),
    compareAtLabel: product.compareAtPrice
      ? formatMoney(product.compareAtPrice)
      : null,
    image: product.featuredImage?.url ?? null,
    available: product.availableForSale,
    tags: product.tags,
    source: "shopify",
    variantId: product.variantId,
    checkoutUrl: null,
    shopifyHandle: product.handle,
  };
}

export async function listMerchProducts(): Promise<{
  meta: Pick<MerchCatalogFile, "dropTitle" | "dropSubtitle" | "dropLive"> & {
    shopifyLive: boolean;
  };
  products: MerchProductView[];
}> {
  const catalog = await readMerchCatalog();
  const meta = {
    dropTitle: catalog.dropTitle,
    dropSubtitle: catalog.dropSubtitle,
    dropLive: catalog.dropLive,
    shopifyLive: false,
  };

  if (isShopifyConfigured()) {
    try {
      const live = await listShopifyProducts(40);
      if (live.length > 0) {
        return {
          meta: { ...meta, shopifyLive: true },
          products: live.map(fromShopify),
        };
      }
    } catch (error) {
      console.error("[merch] Shopify list failed, falling back to catalog", error);
    }
  }

  return {
    meta,
    products: catalog.products.map(fromCatalog),
  };
}

export async function getMerchProduct(
  handle: string,
): Promise<
  | (MerchProductView & {
      images: string[];
      variants: Array<{
        id: string;
        title: string;
        available: boolean;
        priceLabel: string;
      }>;
    })
  | null
> {
  if (isShopifyConfigured()) {
    try {
      const live: ShopifyProductDetail | null = await getShopifyProduct(handle);
      if (live) {
        const base = fromShopify(live);
        return {
          ...base,
          images:
            live.images.length > 0
              ? live.images.map((i) => i.url)
              : base.image
                ? [base.image]
                : [],
          variants: live.variants.map((v) => ({
            id: v.id,
            title: v.title,
            available: v.availableForSale,
            priceLabel: formatMoney(v.price),
          })),
        };
      }
    } catch (error) {
      console.error("[merch] Shopify product failed", error);
    }
  }

  const catalog = await readMerchCatalog();
  const match = catalog.products.find((p) => p.handle === handle);
  if (!match) return null;
  const base = fromCatalog(match);
  return {
    ...base,
    images: base.image ? [base.image] : [],
    variants: [
      {
        id: match.id,
        title: "Default",
        available: match.available !== false,
        priceLabel: base.priceLabel,
      },
    ],
  };
}
