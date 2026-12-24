"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { formatPct, type RateResult } from "@/lib/owner-os/metrics";
import type { BarberRosterEntry, CoachingNote } from "@/lib/owner-os/types";

type Agg = {
  eligibleCompletedVisits: number | null;
  rebookingOffers: number | null;
  confirmedImmediateNextVisits: number | null;
  cancellations: number | null;
  noShows: number | null;
  rebook: RateResult;
  offer: RateResult;
  retention: RateResult;
};

type Row = {
  barber: BarberRosterEntry;
  thisWeek: Agg;
  priorWeek: Agg;
  coaching: CoachingNote[];
};

type Payload = {
  owner: string;
  isDemo: boolean;
  weekStart: string;
  priorWeekStart: string;
  byBarber: Row[];
  note: string;
};

function fmt(n: number | null): string {
  return n == null ? "—" : String(n);
}

function RateCell({ label, rate }: { label: string; rate: RateResult }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-white/35">{label}</p>
      <p className="text-sm text-white">{formatPct(rate)}</p>
      <p className="text-[10px] text-white/35">
        {rate.numerator == null || rate.denominator == null
          ? rate.unavailableReason ?? "unknown"
          : `${rate.numerator}/${rate.denominator}`}
      </p>
    </div>
  );
}

export function PerformanceBoard() {
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/owner/performance")
      .then(async (res) => {
        if (res.status === 401) {
          router.replace("/owner/login");
          return;
        }
        const json = (await res.json()) as Payload & { error?: string };
        if (!res.ok) setError(json.error ?? "Failed");
        else setData(json);
      })
      .catch(() => setError("Failed to load"));
  }, [router]);

  if (error) return <p className="text-sm text-red-300">{error}</p>;
  if (!data) return <p className="text-sm text-white/50">Loading scorecard…</p>;

  return (
    <div>
      <h1 className="font-serif text-3xl text-white">Weekly scorecard</h1>
      <p className="mt-1 text-sm text-white/50">
        Week of {data.weekStart} vs {data.priorWeekStart}
        {data.isDemo ? " · DEMO" : ""}
      </p>
      <p className="mt-3 text-xs leading-relaxed text-white/40">{data.note}</p>

      {data.isDemo ? (
        <div className="mt-4 rounded-xl border border-[#C9A86C]/35 bg-[#C9A86C]/10 px-4 py-3 text-sm text-[#E8D5A3]">
          Demo aggregates — not Booksy live data. Nulls show as — (not zero).
        </div>
      ) : null}

      {!data.byBarber.some((r) => r.thisWeek.eligibleCompletedVisits != null) && !data.isDemo ? (
        <p className="mt-8 rounded-xl border border-dashed border-white/15 px-4 py-10 text-center text-sm text-white/45">
          No real metrics yet. Import a Booksy aggregate CSV when Dot verifies semantics.
        </p>
      ) : null}

      <div className="mt-6 space-y-4">
        {data.byBarber.map((row) => (
          <article
            key={row.barber.id}
            className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-4"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-serif text-xl text-white">{row.barber.shortName}</h2>
              <p className="text-[10px] uppercase tracking-wider text-white/35">
                {row.barber.displayName}
              </p>
            </div>
            {row.barber.notes ? (
              <p className="mt-1 text-xs text-white/40">{row.barber.notes}</p>
            ) : null}

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-white/35">Completed</p>
                <p className="text-sm text-white">{fmt(row.thisWeek.eligibleCompletedVisits)}</p>
                <p className="text-[10px] text-white/35">
                  prior {fmt(row.priorWeek.eligibleCompletedVisits)}
                </p>
              </div>
              <RateCell label="Offer %" rate={row.thisWeek.offer} />
              <RateCell label="Rebook %" rate={row.thisWeek.rebook} />
              <RateCell label="30d return" rate={row.thisWeek.retention} />
            </div>

            <p className="mt-3 text-[11px] text-white/35">
              Cancel {fmt(row.thisWeek.cancellations)} · No-show {fmt(row.thisWeek.noShows)} ·
              excluded from completed
            </p>

            {row.coaching.length ? (
              <div className="mt-3 rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-white/70">
                <p className="text-[10px] uppercase tracking-wider text-[#C9A86C]/80">
                  Owner coaching (private)
                </p>
                {row.coaching.map((c) => (
                  <div key={c.id} className="mt-1">
                    <p>{c.note}</p>
                    {c.goal ? <p className="text-white/45">Goal: {c.goal}</p> : null}
                    {c.ownerSupport ? (
                      <p className="text-white/45">Support: {c.ownerSupport}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  );
}
