"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { formatPct, type RateResult } from "@/lib/owner-os/metrics";
import type { BarberRosterEntry, CoachingNote } from "@/lib/owner-os/types";

type Agg = {
  eligibleCompletedVisits: number | null;
  rebookingOffers: number | null;
  confirmedImmediateNextVisits: number | null;
  newClients: number | null;
  returningClients: number | null;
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
      <p className="text-[13px] text-[var(--owner-muted)]">{label}</p>
      <p className="text-[17px] font-semibold">{formatPct(rate)}</p>
      <p className="text-[12px] text-[var(--owner-muted)]">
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

  if (error) return <p className="text-[17px] underline">{error}</p>;
  if (!data) return <p className="text-[17px] text-[var(--owner-muted)]">Loading scorecard…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Performance</h1>
        <p className="mt-2 text-[17px] text-[var(--owner-muted)]">
          Week of {data.weekStart} vs {data.priorWeekStart}
          {data.isDemo ? " · DEMO" : ""}
        </p>
        <p className="mt-2 text-[15px] text-[var(--owner-muted)]">{data.note}</p>
      </div>

      {data.isDemo ? (
        <p className="rounded-2xl bg-[var(--owner-soft)] px-4 py-3 text-[15px] text-[var(--owner-accent)]">
          Demo aggregates — not Booksy live data. Nulls show as — (not zero).
        </p>
      ) : null}

      {!data.byBarber.some((r) => r.thisWeek.eligibleCompletedVisits != null) && !data.isDemo ? (
        <p className="rounded-3xl bg-white px-4 py-10 text-center text-[17px] text-[var(--owner-muted)]">
          No real metrics yet. Import a Booksy aggregate CSV when Dot verifies semantics.
        </p>
      ) : null}

      <div className="space-y-4">
        {data.byBarber.map((row) => (
          <article key={row.barber.id} className="rounded-[28px] bg-white p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold">{row.barber.shortName}</h2>
              <p className="text-[13px] text-[var(--owner-muted)]">{row.barber.displayName}</p>
            </div>
            {row.barber.notes ? (
              <p className="mt-1 text-[15px] text-[var(--owner-muted)]">{row.barber.notes}</p>
            ) : null}

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <p className="text-[13px] text-[var(--owner-muted)]">Completed</p>
                <p className="text-[17px] font-semibold">{fmt(row.thisWeek.eligibleCompletedVisits)}</p>
                <p className="text-[12px] text-[var(--owner-muted)]">
                  prior {fmt(row.priorWeek.eligibleCompletedVisits)}
                </p>
              </div>
              <RateCell label="Offer %" rate={row.thisWeek.offer} />
              <RateCell label="Rebook %" rate={row.thisWeek.rebook} />
              <RateCell label="30d return" rate={row.thisWeek.retention} />
            </div>

            <p className="mt-3 text-[13px] text-[var(--owner-muted)]">
              New {fmt(row.thisWeek.newClients)} · Returning {fmt(row.thisWeek.returningClients)} ·
              Cancel {fmt(row.thisWeek.cancellations)} · No-show {fmt(row.thisWeek.noShows)}
            </p>

            {row.coaching.length ? (
              <div className="mt-3 rounded-2xl bg-[var(--owner-soft)] px-3 py-2 text-[15px]">
                <p className="font-semibold text-[var(--owner-accent)]">Owner coaching</p>
                {row.coaching.map((c) => (
                  <div key={c.id} className="mt-1 text-[var(--owner-muted-2)]">
                    <p>{c.note}</p>
                    {c.goal ? <p>Goal: {c.goal}</p> : null}
                    {c.ownerSupport ? <p>Support: {c.ownerSupport}</p> : null}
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
