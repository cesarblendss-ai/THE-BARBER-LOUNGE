# Current Session

**Last verified:** 2026-12-03

## Finished (this run)

- **Shopify merch drop on Barber Lounge site** — `/shop`, `/shop/[handle]`, Storefront checkout API, orders webhook → ntfy + `/admin/merch`, Header/Footer Shop links (EN + ES), catalog fallback for pre-env UI.
- Branch: `cursor/shopify-merch-drop-c298`

## Cesar next (drop tomorrow)

1. Approve Vercel team access if prompted so env can be set
2. Create hoodie products in Shopify (sizes + photos + inventory)
3. Set Production env: `SHOPIFY_STORE_DOMAIN`, `SHOPIFY_STOREFRONT_ACCESS_TOKEN`, `SHOPIFY_WEBHOOK_SECRET` (+ optional store/admin URLs)
4. Webhook `orders/create` → `https://thebarberloungeca.com/api/shopify/webhooks/orders`
5. Redeploy + smoke-test Buy now on `/shop` before posting the drop

See `shopify-merch-drop.md`.
