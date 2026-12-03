"use client";

import { useState } from "react";

import { BuyButton } from "@/components/shop/BuyButton";

type Variant = {
  id: string;
  title: string;
  available: boolean;
  priceLabel: string;
};

type ProductBuyPanelProps = {
  handle: string;
  checkoutUrl?: string | null;
  available: boolean;
  variants: Variant[];
  defaultVariantId?: string | null;
};

export function ProductBuyPanel({
  handle,
  checkoutUrl,
  available,
  variants,
  defaultVariantId,
}: ProductBuyPanelProps) {
  const selectable = variants.filter((v) => v.id);
  const initial =
    selectable.find((v) => v.id === defaultVariantId && v.available)?.id ??
    selectable.find((v) => v.available)?.id ??
    selectable[0]?.id ??
    null;
  const [variantId, setVariantId] = useState<string | null>(initial);
  const selected = selectable.find((v) => v.id === variantId) ?? null;
  const showPicker = selectable.length > 1;

  return (
    <div className="mt-8 max-w-sm space-y-4">
      {showPicker ? (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
            Size
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {selectable.map((variant) => {
              const active = variant.id === variantId;
              return (
                <button
                  key={variant.id}
                  type="button"
                  disabled={!variant.available}
                  onClick={() => setVariantId(variant.id)}
                  className={[
                    "min-w-[3.25rem] rounded-md border px-3 py-2 text-sm transition",
                    active
                      ? "border-[#C9A86C] bg-[#C9A86C]/15 text-[#E8D5A3]"
                      : "border-white/15 text-white/70 hover:border-white/35",
                    !variant.available ? "cursor-not-allowed opacity-35 line-through" : "",
                  ].join(" ")}
                >
                  {variant.title}
                </button>
              );
            })}
          </div>
          {selected ? (
            <p className="mt-2 text-sm text-white/45">{selected.priceLabel}</p>
          ) : null}
        </div>
      ) : null}

      <BuyButton
        handle={handle}
        variantId={variantId}
        checkoutUrl={checkoutUrl}
        available={available && (selected?.available ?? available)}
        label="Checkout"
      />
    </div>
  );
}
