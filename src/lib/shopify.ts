/**
 * Shopify Storefront API (public storefront token — not Admin API).
 * Set on Vercel:
 *   SHOPIFY_STORE_DOMAIN=your-store.myshopify.com
 *   SHOPIFY_STOREFRONT_ACCESS_TOKEN=...
 * Optional:
 *   NEXT_PUBLIC_SHOPIFY_STORE_URL=https://your-store.myshopify.com
 *   SHOPIFY_ADMIN_URL=https://admin.shopify.com/store/...
 */

export type ShopifyMoney = {
  amount: string;
  currencyCode: string;
};

export type ShopifyProductCard = {
  id: string;
  handle: string;
  title: string;
  description: string;
  availableForSale: boolean;
  featuredImage: { url: string; altText: string | null } | null;
  price: ShopifyMoney;
  compareAtPrice: ShopifyMoney | null;
  variantId: string | null;
  tags: string[];
  productType: string;
};

export type ShopifyProductDetail = ShopifyProductCard & {
  images: Array<{ url: string; altText: string | null }>;
  variants: Array<{
    id: string;
    title: string;
    availableForSale: boolean;
    price: ShopifyMoney;
    selectedOptions: Array<{ name: string; value: string }>;
  }>;
};

const API_VERSION = "2024-10";

export function getShopifyStoreDomain(): string | null {
  const raw =
    process.env.SHOPIFY_STORE_DOMAIN?.trim() ||
    process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN?.trim() ||
    "";
  if (!raw) return null;
  return raw.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

export function getShopifyStorefrontToken(): string | null {
  return process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN?.trim() || null;
}

export function isShopifyConfigured(): boolean {
  return Boolean(getShopifyStoreDomain() && getShopifyStorefrontToken());
}

export function getShopifyStorefrontUrl(): string | null {
  const explicit = process.env.NEXT_PUBLIC_SHOPIFY_STORE_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");
  const domain = getShopifyStoreDomain();
  return domain ? `https://${domain}` : null;
}

export function getShopifyAdminUrl(): string | null {
  return process.env.SHOPIFY_ADMIN_URL?.trim()?.replace(/\/$/, "") || null;
}

type GraphqlResult<T> = {
  data?: T;
  errors?: Array<{ message: string }>;
};

async function storefrontFetch<T>(
  query: string,
  variables?: Record<string, unknown>,
  options?: { cache?: RequestCache | "revalidate" },
): Promise<T> {
  const domain = getShopifyStoreDomain();
  const token = getShopifyStorefrontToken();
  if (!domain || !token) {
    throw new Error("Shopify Storefront is not configured.");
  }

  const cacheMode = options?.cache ?? "revalidate";
  const res = await fetch(`https://${domain}/api/${API_VERSION}/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": token,
    },
    body: JSON.stringify({ query, variables }),
    ...(cacheMode === "revalidate"
      ? { next: { revalidate: 60 } }
      : { cache: "no-store" as const }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Shopify Storefront HTTP ${res.status}: ${text.slice(0, 200)}`);
  }

  const json = (await res.json()) as GraphqlResult<T>;
  if (json.errors?.length) {
    throw new Error(json.errors.map((e) => e.message).join("; "));
  }
  if (!json.data) {
    throw new Error("Shopify Storefront returned empty data.");
  }
  return json.data;
}

function mapMoney(
  node?: { amount: string; currencyCode: string } | null,
): ShopifyMoney | null {
  if (!node?.amount) return null;
  return { amount: node.amount, currencyCode: node.currencyCode || "USD" };
}

type ProductNode = {
  id: string;
  handle: string;
  title: string;
  description: string;
  availableForSale: boolean;
  productType: string;
  tags: string[];
  featuredImage?: { url: string; altText: string | null } | null;
  priceRange: { minVariantPrice: { amount: string; currencyCode: string } };
  compareAtPriceRange?: {
    minVariantPrice: { amount: string; currencyCode: string };
  };
  variants: {
    nodes: Array<{
      id: string;
      title: string;
      availableForSale: boolean;
      price: { amount: string; currencyCode: string };
      selectedOptions: Array<{ name: string; value: string }>;
    }>;
  };
  images?: {
    nodes: Array<{ url: string; altText: string | null }>;
  };
};

function mapCard(node: ProductNode): ShopifyProductCard {
  const firstVariant = node.variants.nodes[0] ?? null;
  return {
    id: node.id,
    handle: node.handle,
    title: node.title,
    description: node.description,
    availableForSale: node.availableForSale,
    featuredImage: node.featuredImage
      ? { url: node.featuredImage.url, altText: node.featuredImage.altText }
      : null,
    price: mapMoney(node.priceRange.minVariantPrice) ?? {
      amount: "0.00",
      currencyCode: "USD",
    },
    compareAtPrice: mapMoney(node.compareAtPriceRange?.minVariantPrice),
    variantId: firstVariant?.id ?? null,
    tags: node.tags ?? [],
    productType: node.productType ?? "",
  };
}

const PRODUCT_CARD_FIELDS = `
  id
  handle
  title
  description
  availableForSale
  productType
  tags
  featuredImage { url altText }
  priceRange { minVariantPrice { amount currencyCode } }
  compareAtPriceRange { minVariantPrice { amount currencyCode } }
  variants(first: 25) {
    nodes {
      id
      title
      availableForSale
      price { amount currencyCode }
      selectedOptions { name value }
    }
  }
`;

export async function listShopifyProducts(limit = 24): Promise<ShopifyProductCard[]> {
  const data = await storefrontFetch<{
    products: { nodes: ProductNode[] };
  }>(
    `query ListProducts($first: Int!) {
      products(first: $first, sortKey: UPDATED_AT, reverse: true) {
        nodes { ${PRODUCT_CARD_FIELDS} }
      }
    }`,
    { first: Math.min(Math.max(limit, 1), 50) },
  );
  return data.products.nodes.map(mapCard);
}

export async function getShopifyProduct(
  handle: string,
): Promise<ShopifyProductDetail | null> {
  const data = await storefrontFetch<{
    product: (ProductNode & {
      images: { nodes: Array<{ url: string; altText: string | null }> };
    }) | null;
  }>(
    `query ProductByHandle($handle: String!) {
      product(handle: $handle) {
        ${PRODUCT_CARD_FIELDS}
        images(first: 8) { nodes { url altText } }
      }
    }`,
    { handle },
  );

  if (!data.product) return null;
  const card = mapCard(data.product);
  return {
    ...card,
    images: data.product.images.nodes.map((img) => ({
      url: img.url,
      altText: img.altText,
    })),
    variants: data.product.variants.nodes.map((v) => ({
      id: v.id,
      title: v.title,
      availableForSale: v.availableForSale,
      price: mapMoney(v.price) ?? card.price,
      selectedOptions: v.selectedOptions,
    })),
  };
}

export async function createShopifyCheckout(
  variantId: string,
  quantity = 1,
): Promise<{ checkoutUrl: string; cartId: string }> {
  const data = await storefrontFetch<{
    cartCreate: {
      cart: { id: string; checkoutUrl: string } | null;
      userErrors: Array<{ message: string }>;
    };
  }>(
    `mutation CartCreate($lines: [CartLineInput!]!) {
      cartCreate(input: { lines: $lines }) {
        cart { id checkoutUrl }
        userErrors { message }
      }
    }`,
    {
      lines: [{ merchandiseId: variantId, quantity }],
    },
    { cache: "no-store" },
  );

  const errors = data.cartCreate.userErrors;
  if (errors?.length) {
    throw new Error(errors.map((e) => e.message).join("; "));
  }
  const cart = data.cartCreate.cart;
  if (!cart?.checkoutUrl) {
    throw new Error("Shopify did not return a checkout URL.");
  }
  return { checkoutUrl: cart.checkoutUrl, cartId: cart.id };
}

export function formatMoney(money: ShopifyMoney): string {
  const amount = Number(money.amount);
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: money.currencyCode || "USD",
    }).format(Number.isFinite(amount) ? amount : 0);
  } catch {
    return `$${money.amount}`;
  }
}
