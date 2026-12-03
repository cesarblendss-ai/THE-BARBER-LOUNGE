import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ProductBuyPanel } from "@/components/shop/ProductBuyPanel";
import { getMerchProduct, listMerchProducts } from "@/lib/merch-catalog";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ handle: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { handle } = await params;
  const product = await getMerchProduct(handle);
  if (!product) {
    return buildPageMetadata({
      title: "Product",
      description: "The Barber Lounge shop",
      path: `/shop/${handle}`,
    });
  }
  return buildPageMetadata({
    title: product.title,
    description: product.description.slice(0, 155),
    path: `/shop/${handle}`,
  });
}

export async function generateStaticParams() {
  const { products } = await listMerchProducts();
  return products.map((p) => ({ handle: p.handle }));
}

export default async function ShopProductPage({ params }: PageProps) {
  const { handle } = await params;
  const product = await getMerchProduct(handle);
  if (!product) notFound();

  const hero = product.images[0] ?? product.image;

  return (
    <section className="bg-black px-5 pb-24 pt-28 text-white sm:px-8 sm:pb-28 sm:pt-32">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-2 lg:gap-14">
        <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-white/10 bg-white/5">
          {hero ? (
            <Image
              src={hero}
              alt={product.title}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          ) : null}
        </div>

        <div>
          <Link
            href="/shop"
            className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45 transition hover:text-[#E8D5A3]"
          >
            ← Back to shop
          </Link>
          <h1 className="mt-4 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
            {product.title}
          </h1>
          <p className="mt-3 text-lg text-white/70">
            {product.priceLabel}
            {product.compareAtLabel ? (
              <span className="ml-2 text-base text-white/35 line-through">
                {product.compareAtLabel}
              </span>
            ) : null}
          </p>
          <p className="mt-6 text-sm leading-relaxed text-white/60">{product.description}</p>

          <ProductBuyPanel
            handle={product.handle}
            checkoutUrl={product.checkoutUrl}
            available={product.available}
            defaultVariantId={product.variantId ?? product.variants[0]?.id}
            variants={product.variants}
          />
        </div>
      </div>
    </section>
  );
}
