import { createHmac, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";

import { recordMerchOrder } from "@/lib/merch-orders-store";
import { sendNtfyPush } from "@/lib/notifications";

export const runtime = "nodejs";

function verifyShopifyHmac(rawBody: string, hmacHeader: string | null): boolean {
  const secret = process.env.SHOPIFY_WEBHOOK_SECRET?.trim();
  if (!secret || !hmacHeader) return false;
  const digest = createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
  try {
    const a = Buffer.from(digest);
    const b = Buffer.from(hmacHeader);
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

type ShopifyOrderPayload = {
  id?: number | string;
  name?: string;
  email?: string;
  total_price?: string;
  currency?: string;
  financial_status?: string;
  created_at?: string;
  line_items?: Array<{ title?: string; quantity?: number; sku?: string }>;
};

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const hmac = request.headers.get("x-shopify-hmac-sha256");

  if (process.env.SHOPIFY_WEBHOOK_SECRET?.trim()) {
    if (!verifyShopifyHmac(rawBody, hmac)) {
      return NextResponse.json({ error: "Invalid HMAC." }, { status: 401 });
    }
  } else {
    console.warn("[shopify-webhook] SHOPIFY_WEBHOOK_SECRET unset — accepting without HMAC (dev only)");
  }

  let payload: ShopifyOrderPayload;
  try {
    payload = JSON.parse(rawBody) as ShopifyOrderPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const lineItems = (payload.line_items ?? []).map((item) => ({
    title: item.title ?? "Item",
    quantity: Number(item.quantity) || 1,
    sku: item.sku ?? null,
  }));

  const order = await recordMerchOrder({
    shopifyOrderId: payload.id != null ? String(payload.id) : null,
    orderNumber: payload.name ?? null,
    email: payload.email ?? null,
    total: payload.total_price ?? null,
    currency: payload.currency ?? "USD",
    lineItems,
    financialStatus: payload.financial_status ?? null,
    createdAt: payload.created_at,
    rawSource: "shopify-webhook",
  });

  try {
    await sendNtfyPush({
      title: `Merch order ${order.orderNumber ?? order.id}`,
      body: [
        order.total ? `Total: ${order.currency ?? "USD"} ${order.total}` : null,
        order.email ? `Email: ${order.email}` : null,
        ...lineItems.map((l) => `• ${l.quantity}× ${l.title}`),
        "",
        "Tracked in Barber Lounge Hub → Merch drop",
      ]
        .filter(Boolean)
        .join("\n"),
      tags: "barber,merch,shopping_bags",
      priority: "high",
    });
  } catch (error) {
    console.error("[shopify-webhook] ntfy failed", error);
  }

  return NextResponse.json({ ok: true, id: order.id });
}
