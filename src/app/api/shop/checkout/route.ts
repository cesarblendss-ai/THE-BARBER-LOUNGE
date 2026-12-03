import { NextRequest, NextResponse } from "next/server";

import { createShopifyCheckout, isShopifyConfigured } from "@/lib/shopify";
import { readMerchCatalog } from "@/lib/merch-catalog";

export const runtime = "nodejs";

type Body = {
  variantId?: string;
  handle?: string;
  quantity?: number;
};

export async function POST(request: NextRequest) {
  try {
    let body: Body;
    try {
      body = (await request.json()) as Body;
    } catch {
      return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
    }

    const quantity = Math.min(Math.max(Number(body.quantity) || 1, 1), 10);

    if (isShopifyConfigured() && body.variantId?.trim()) {
      const checkout = await createShopifyCheckout(body.variantId.trim(), quantity);
      return NextResponse.json({
        success: true,
        checkoutUrl: checkout.checkoutUrl,
        source: "shopify",
      });
    }

    if (body.handle?.trim()) {
      const catalog = await readMerchCatalog();
      const product = catalog.products.find((p) => p.handle === body.handle?.trim());
      if (product?.checkoutUrl?.trim()) {
        return NextResponse.json({
          success: true,
          checkoutUrl: product.checkoutUrl.trim(),
          source: "catalog",
        });
      }
      if (product?.shopifyHandle?.trim() && process.env.NEXT_PUBLIC_SHOPIFY_STORE_URL) {
        const base = process.env.NEXT_PUBLIC_SHOPIFY_STORE_URL.replace(/\/$/, "");
        return NextResponse.json({
          success: true,
          checkoutUrl: `${base}/products/${product.shopifyHandle.trim()}`,
          source: "store-url",
        });
      }
    }

    return NextResponse.json(
      {
        error:
          "Checkout is not connected yet. Add Shopify Storefront credentials on Vercel, or set a checkoutUrl on the product.",
      },
      { status: 503 },
    );
  } catch (error) {
    console.error("[shop/checkout]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Checkout failed." },
      { status: 500 },
    );
  }
}
