import type { Metadata } from "next";
import Link from "next/link";

import { ProductCard } from "@/components/shop/ProductCard";
import { listMerchProducts } from "@/lib/merch-catalog";
import { buildPageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/content";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "Shop — Lounge Drop",
  description:
    "Shop The Barber Lounge drop — hoodies and gear from the Antioch shop. Limited runs, live checkout.",
  path: "/shop",
});

export default async function ShopPage() {
  const { meta, products } = await listMerchProducts();

  return (
    <section className="bg-black px-5 pb-24 pt-28 text-white sm:px-8 sm:pb-28 sm:pt-32">
      <div className="mx-auto max-w-6xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#C9A86C]/80">
          Merch
        </p>
        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
              {meta.dropTitle}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-white/60">{meta.dropSubtitle}</p>
          </div>
          <p className="text-xs uppercase tracking-[0.14em] text-white/35">
            {meta.shopifyLive ? "Live from Shopify" : "Drop catalog"}
          </p>
        </div>

        {!meta.dropLive ? (
          <div className="mt-12 rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-10 text-center">
            <p className="font-serif text-2xl text-white">Drop opens soon</p>
            <p className="mt-3 text-sm text-white/55">
              Follow {SITE.instagram} — we&apos;ll post when hoodies go live.
            </p>
          </div>
        ) : products.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-10 text-center">
            <p className="font-serif text-2xl text-white">Products loading</p>
            <p className="mt-3 text-sm text-white/55">
              Connect Shopify Storefront on Vercel, or add items in the merch catalog. Call{" "}
              <a href={`tel:${SITE.phoneTel}`} className="text-[#E8D5A3]">
                {SITE.phone}
              </a>{" "}
              for the drop in the meantime.
            </p>
          </div>
        ) : (
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        <p className="mt-14 text-center text-sm text-white/40">
          Questions?{" "}
          <Link href="/contact" className="text-[#E8D5A3] hover:underline">
            Visit the shop
          </Link>{" "}
          or DM {SITE.instagram}.
        </p>
      </div>
    </section>
  );
}
