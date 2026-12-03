"use client";

import { useState } from "react";

import { parseJsonResponse } from "@/lib/fetch-json";

type BuyButtonProps = {
  variantId?: string | null;
  handle: string;
  checkoutUrl?: string | null;
  available: boolean;
  label?: string;
  className?: string;
};

export function BuyButton({
  variantId,
  handle,
  checkoutUrl,
  available,
  label = "Buy now",
  className = "",
}: BuyButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onBuy() {
    setError(null);
    if (!available) return;

    if (checkoutUrl) {
      window.location.assign(checkoutUrl);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/shop/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: variantId || undefined,
          handle,
          quantity: 1,
        }),
      });
      const data = await parseJsonResponse<{ checkoutUrl?: string; error?: string }>(res);
      if (!res.ok || !data?.checkoutUrl) {
        throw new Error(data?.error ?? "Checkout unavailable.");
      }
      window.location.assign(data.checkoutUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start checkout.");
      setLoading(false);
    }
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => void onBuy()}
        disabled={!available || loading}
        data-analytics-label={`Merch buy ${handle}`}
        className="tim-gold-btn inline-flex w-full items-center justify-center rounded-md px-5 py-3.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#1a140c] transition enabled:hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {loading ? "Opening checkout…" : available ? label : "Sold out"}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-xs text-red-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}
