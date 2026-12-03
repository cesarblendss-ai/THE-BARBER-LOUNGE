import Image from "next/image";
import Link from "next/link";

import { BuyButton } from "@/components/shop/BuyButton";
import type { MerchProductView } from "@/lib/merch-catalog";

export function ProductCard({ product }: { product: MerchProductView }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
      <Link href={`/shop/${product.handle}`} className="relative aspect-[4/5] bg-white/5">
        {product.image ? (
          <Image
            src={product.image}
            alt={product.title}
            fill
            sizes="(max-width: 768px) 100vw, 33vw"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-white/35">
            Photo coming
          </div>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <h2 className="font-serif text-xl font-semibold text-white">
            <Link href={`/shop/${product.handle}`} className="hover:text-[#E8D5A3]">
              {product.title}
            </Link>
          </h2>
          <p className="mt-1 text-sm text-white/55">
            {product.priceLabel}
            {product.compareAtLabel ? (
              <span className="ml-2 text-white/35 line-through">{product.compareAtLabel}</span>
            ) : null}
          </p>
        </div>
        <p className="line-clamp-3 text-sm leading-relaxed text-white/50">{product.description}</p>
        <BuyButton
          handle={product.handle}
          variantId={product.variantId}
          checkoutUrl={product.checkoutUrl}
          available={product.available}
          className="mt-auto"
        />
      </div>
    </article>
  );
}
