import type { Metadata } from "next";
import Link from "next/link";

import { SectionLabel } from "@/components/SectionLabel";
import { listMerchOrders } from "@/lib/merch-orders-store";
import { listMerchProducts } from "@/lib/merch-catalog";
import {
  getShopifyAdminUrl,
  getShopifyStoreDomain,
  getShopifyStorefrontUrl,
  isShopifyConfigured,
} from "@/lib/shopify";
import { SITE } from "@/lib/content";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Merch drop — ${SITE.name}`,
  robots: { index: false, follow: false },
};

export default async function AdminMerchPage() {
  const [{ meta, products }, orders] = await Promise.all([
    listMerchProducts(),
    listMerchOrders(30),
  ]);

  const shopifyLive = isShopifyConfigured();
  const storeUrl = getShopifyStorefrontUrl();
  const adminUrl = getShopifyAdminUrl();
  const domain = getShopifyStoreDomain();

  return (
    <section className="bg-bone px-4 pb-16 pt-28 sm:px-6 sm:pt-32">
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <SectionLabel>Staff</SectionLabel>
          <h1 className="mt-3 font-serif text-4xl font-semibold text-charcoal sm:text-5xl">
            Merch drop
          </h1>
          <p className="mt-4 text-lg text-charcoal/70">
            Track the hoodie drop on the live site and Shopify orders in one place.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-charcoal/10 bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-brass">Live shop</p>
            <p className="mt-2 font-serif text-xl text-charcoal">{meta.dropTitle}</p>
            <p className="mt-1 text-sm text-charcoal/60">{meta.dropSubtitle}</p>
            <p className="mt-3 text-sm text-charcoal/70">
              {products.length} product{products.length === 1 ? "" : "s"} ·{" "}
              {meta.dropLive ? "Drop live" : "Drop hidden"} ·{" "}
              {shopifyLive || meta.shopifyLive ? "Shopify connected" : "Catalog fallback"}
            </p>
            <Link
              href="/shop"
              className="mt-4 inline-flex text-sm font-semibold text-brass-dark underline-offset-2 hover:underline"
            >
              Open /shop →
            </Link>
          </div>

          <div className="rounded-2xl border border-charcoal/10 bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-brass">Shopify</p>
            <ul className="mt-3 space-y-2 text-sm text-charcoal/70">
              <li>Domain: {domain ?? "not set"}</li>
              <li>Storefront token: {shopifyLive ? "set" : "missing"}</li>
              <li>
                Store URL:{" "}
                {storeUrl ? (
                  <a href={storeUrl} className="text-brass-dark underline-offset-2 hover:underline">
                    {storeUrl}
                  </a>
                ) : (
                  "not set"
                )}
              </li>
            </ul>
            {adminUrl ? (
              <a
                href={adminUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex text-sm font-semibold text-brass-dark underline-offset-2 hover:underline"
              >
                Open Shopify Admin →
              </a>
            ) : (
              <p className="mt-4 text-xs text-charcoal/50">
                Set `SHOPIFY_ADMIN_URL` on Vercel for a one-tap admin link.
              </p>
            )}
          </div>
        </div>

        <div className="mt-8 rounded-2xl border border-charcoal/10 bg-white p-5">
          <h2 className="font-serif text-2xl font-semibold text-charcoal">Recent orders</h2>
          <p className="mt-1 text-sm text-charcoal/55">
            Filled by Shopify `orders/create` webhook → `/api/shopify/webhooks/orders`
          </p>
          {orders.length === 0 ? (
            <p className="mt-6 text-sm text-charcoal/60">No tracked merch orders yet.</p>
          ) : (
            <ul className="mt-6 divide-y divide-charcoal/10">
              {orders.map((order) => (
                <li key={order.id} className="py-3 text-sm text-charcoal/80">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-semibold text-charcoal">
                      {order.orderNumber ?? order.id}
                    </p>
                    <p>
                      {order.currency ?? "USD"} {order.total ?? "—"}
                    </p>
                  </div>
                  <p className="mt-1 text-charcoal/55">
                    {order.email ?? "no email"} · {order.financialStatus ?? "status unknown"}
                  </p>
                  <p className="mt-1 text-charcoal/60">
                    {order.lineItems.map((l) => `${l.quantity}× ${l.title}`).join(" · ")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-8 rounded-2xl border border-dashed border-charcoal/20 bg-white/70 p-5 text-sm text-charcoal/70">
          <p className="font-semibold text-charcoal">Drop checklist</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5">
            <li>Create hoodies in Shopify (title, price, photos, sizes, inventory).</li>
            <li>
              Vercel env: `SHOPIFY_STORE_DOMAIN`, `SHOPIFY_STOREFRONT_ACCESS_TOKEN`, optional
              `NEXT_PUBLIC_SHOPIFY_STORE_URL`, `SHOPIFY_WEBHOOK_SECRET`, `SHOPIFY_ADMIN_URL`.
            </li>
            <li>
              Shopify webhook `orders/create` →{" "}
              `https://thebarberloungeca.com/api/shopify/webhooks/orders`
            </li>
            <li>Smoke-test Buy now on `/shop` before posting the drop.</li>
          </ol>
        </div>

        <p className="mt-8 text-center text-sm">
          <Link href="/admin" className="text-brass-dark underline-offset-2 hover:underline">
            ← Back to hub
          </Link>
        </p>
      </div>
    </section>
  );
}
