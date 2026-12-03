# Shopify merch drop (`/shop`)

**Last verified:** 2026-12-03  
**Status:** Code ready on branch `cursor/shopify-merch-drop-c298` — **live checkout blocked until Cesar sets Shopify Vercel env + products.**

---

## What ships

| Surface | Path | Notes |
|---------|------|-------|
| Public shop | `/shop`, `/shop/[handle]` | Catalog fallback → Shopify Storefront when env set |
| Checkout | `/api/shop/checkout` | Creates Shopify Cart → redirects to Shopify checkout |
| Orders webhook | `/api/shopify/webhooks/orders` | HMAC + ntfy + hub list |
| Staff hub | `/admin/merch` | Drop status, Shopify link, recent orders |

Fallback catalog: `data/merch-products.json` (two hoodie stubs so `/shop` is not empty before Storefront is connected).

---

## Cesar checklist (drop day)

1. **Shopify Admin** — create hoodie products (sizes, photos, inventory, prices).
2. **Custom app → Storefront API** — scopes: read products, write carts. Copy token.
3. **Vercel Production env** (project `the-barber-lounge`):
   - `SHOPIFY_STORE_DOMAIN` = `your-store.myshopify.com`
   - `SHOPIFY_STOREFRONT_ACCESS_TOKEN` = storefront token
   - Optional: `NEXT_PUBLIC_SHOPIFY_STORE_URL`, `SHOPIFY_ADMIN_URL`
   - `SHOPIFY_WEBHOOK_SECRET` = webhook signing secret
4. **Webhook** — Shopify `orders/create` → `https://thebarberloungeca.com/api/shopify/webhooks/orders`
5. Redeploy after env save.
6. Smoke-test **Buy now** on https://thebarberloungeca.com/shop before posting the drop.

---

## Hub tracking note

Orders are written to JSON (`/tmp` on Vercel). Same ephemeral pattern as leads — ntfy + Shopify Admin remain source of truth for money; hub shows recent webhook hits on the instance that received them.
