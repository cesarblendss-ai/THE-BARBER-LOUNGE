"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import type { BarberRosterEntry, CoachingNote } from "@/lib/owner-os/types";

type Agg = {
  productsSold: number | null;
  clientsRebooked: number | null;
  videosMade: number | null;
  eligibleCompletedVisits: number | null;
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

function Stat({
  label,
  value,
  prior,
}: {
  label: string;
  value: number | null;
  prior: number | null;
}) {
  return (
    <div className="rounded-2xl bg-[var(--owner-soft)] px-3 py-3">
      <p className="text-[13px] text-[var(--owner-muted)]">{label}</p>
      <p className="mt-1 text-3xl font-bold tracking-tight text-[var(--owner-accent)]">
        {fmt(value)}
      </p>
      <p className="mt-1 text-[13px] text-[var(--owner-muted)]">prior week {fmt(prior)}</p>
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

  const shop = data.byBarber.reduce(
    (acc, row) => {
      const add = (a: number | null, b: number | null) =>
        a == null && b == null ? null : (a ?? 0) + (b ?? 0);
      return {
        productsSold: add(acc.productsSold, row.thisWeek.productsSold),
        clientsRebooked: add(acc.clientsRebooked, row.thisWeek.clientsRebooked),
        videosMade: add(acc.videosMade, row.thisWeek.videosMade),
      };
    },
    {
      productsSold: null as number | null,
      clientsRebooked: null as number | null,
      videosMade: null as number | null,
    },
  );

  const hasAny = data.byBarber.some(
    (r) =>
      r.thisWeek.productsSold != null ||
      r.thisWeek.clientsRebooked != null ||
      r.thisWeek.videosMade != null ||
      r.thisWeek.eligibleCompletedVisits != null,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Performance</h1>
        <p className="mt-2 text-[17px] text-[var(--owner-muted)]">
          Week of {data.weekStart}
          {data.isDemo ? " · DEMO" : ""}
        </p>
        <p className="mt-2 text-[15px] text-[var(--owner-muted)]">
          Products sold · clients rebooked · videos made. Counts only — null means unknown, not zero.
        </p>
      </div>

      {data.isDemo ? (
        <p className="rounded-2xl bg-[var(--owner-soft)] px-4 py-3 text-[15px] text-[var(--owner-accent)]">
          Demo aggregates — not Booksy live data.
        </p>
      ) : null}

      {!hasAny && !data.isDemo ? (
        <p className="rounded-3xl bg-white px-4 py-10 text-center text-[17px] text-[var(--owner-muted)]">
          No real metrics yet. Import a staff aggregate CSV when Dot verifies columns.
        </p>
      ) : null}

      <section className="grid grid-cols-3 gap-3">
        <div className="rounded-[28px] bg-[var(--owner-accent)] p-4 text-white">
          <p className="text-[13px] text-white/80">Shop products</p>
          <p className="mt-1 text-3xl font-bold">{fmt(shop.productsSold)}</p>
        </div>
        <div className="rounded-[28px] bg-white p-4">
          <p className="text-[13px] text-[var(--owner-muted)]">Clients rebooked</p>
          <p className="mt-1 text-3xl font-bold text-[var(--owner-accent)]">
            {fmt(shop.clientsRebooked)}
          </p>
        </div>
        <div className="rounded-[28px] bg-white p-4">
          <p className="text-[13px] text-[var(--owner-muted)]">Videos made</p>
          <p className="mt-1 text-3xl font-bold text-[var(--owner-accent)]">
            {fmt(shop.videosMade)}
          </p>
        </div>
      </section>

      <div className="space-y-4">
        {data.byBarber.map((row) => (
          <article key={row.barber.id} className="rounded-[28px] bg-white p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold">{row.barber.shortName}</h2>
              <p className="text-[13px] text-[var(--owner-muted)]">
                {fmt(row.thisWeek.eligibleCompletedVisits)} visits
              </p>
            </div>
            {row.barber.notes ? (
              <p className="mt-1 text-[15px] text-[var(--owner-muted)]">{row.barber.notes}</p>
            ) : null}

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Stat
                label="Products sold"
                value={row.thisWeek.productsSold}
                prior={row.priorWeek.productsSold}
              />
              <Stat
                label="Clients rebooked"
                value={row.thisWeek.clientsRebooked}
                prior={row.priorWeek.clientsRebooked}
              />
              <Stat
                label="Videos made"
                value={row.thisWeek.videosMade}
                prior={row.priorWeek.videosMade}
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={`/owner/assistant?q=${encodeURIComponent(`How is ${row.barber.shortName} this week on products, rebooks, and videos?`)}`}
                className="flex h-12 items-center rounded-2xl bg-[var(--owner-soft)] px-4 text-[15px] font-semibold text-[var(--owner-accent)]"
              >
                Ask AI
              </Link>
              <Link
                href="/owner/pipelines"
                className="flex h-12 items-center rounded-2xl bg-[var(--owner-input)] px-4 text-[15px] font-semibold text-[var(--owner-muted-2)]"
              >
                Open reels
              </Link>
            </div>

            {row.coaching.length ? (
              <div className="mt-3 rounded-2xl bg-[var(--owner-soft)] px-3 py-2 text-[15px]">
                <p className="font-semibold text-[var(--owner-accent)]">Owner coaching</p>
                {row.coaching.map((c) => (
                  <div key={c.id} className="mt-1 text-[var(--owner-muted-2)]">
                    <p>{c.note}</p>
                    {c.goal ? <p>Goal: {c.goal}</p> : null}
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
