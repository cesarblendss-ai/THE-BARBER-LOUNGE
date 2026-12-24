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
  byBarber: Row[];
};

function fmt(n: number | null): string {
  return n == null ? "—" : String(n);
}

function delta(curr: number | null, prior: number | null): string {
  if (curr == null || prior == null) return "";
  const d = curr - prior;
  if (d === 0) return "·";
  return d > 0 ? `↑${d}` : `↓${Math.abs(d)}`;
}

function Metric({
  label,
  value,
  prior,
}: {
  label: string;
  value: number | null;
  prior: number | null;
}) {
  const d = delta(value, prior);
  return (
    <div className="min-w-0 rounded-2xl bg-[var(--owner-soft)] px-3 py-2">
      <p className="text-[12px] text-[var(--owner-muted)]">{label}</p>
      <p className="text-xl font-bold text-[var(--owner-accent)]">
        {fmt(value)}
        {d ? <span className="ml-1 text-[12px] font-semibold text-[var(--owner-muted)]">{d}</span> : null}
      </p>
    </div>
  );
}

export function PerformanceBoard() {
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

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

  const focus =
    data.owner === "cesar"
      ? "Growth view — products, rebooks, videos. Open Reels for engagement."
      : "Floor view — rebooks and visits first. Coach from the row.";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Performance</h1>
        <p className="mt-2 text-[17px] text-[var(--owner-muted)]">
          Week of {data.weekStart}
          {data.isDemo ? " · DEMO" : ""}
        </p>
        <p className="mt-1 text-[15px] text-[var(--owner-muted)]">{focus}</p>
      </div>

      <section className="grid grid-cols-3 gap-2">
        <div className="rounded-[22px] bg-[var(--owner-accent)] p-3 text-white">
          <p className="text-[12px] text-white/80">Products</p>
          <p className="mt-1 text-2xl font-bold">{fmt(shop.productsSold)}</p>
        </div>
        <div className="rounded-[22px] bg-white p-3">
          <p className="text-[12px] text-[var(--owner-muted)]">Rebooked</p>
          <p className="mt-1 text-2xl font-bold text-[var(--owner-accent)]">
            {fmt(shop.clientsRebooked)}
          </p>
        </div>
        <div className="rounded-[22px] bg-white p-3">
          <p className="text-[12px] text-[var(--owner-muted)]">Videos</p>
          <p className="mt-1 text-2xl font-bold text-[var(--owner-accent)]">
            {fmt(shop.videosMade)}
          </p>
        </div>
      </section>

      <div className="space-y-3">
        {data.byBarber.map((row) => {
          const open = expandedId === row.barber.id;
          return (
            <article key={row.barber.id} className="rounded-[28px] bg-white p-4">
              <button
                type="button"
                onClick={() => setExpandedId(open ? null : row.barber.id)}
                className="flex w-full items-center justify-between gap-3 text-left"
              >
                <div>
                  <p className="text-lg font-bold">{row.barber.shortName}</p>
                  <p className="text-[13px] text-[var(--owner-muted)]">
                    {fmt(row.thisWeek.eligibleCompletedVisits)} visits · tap for coaching
                  </p>
                </div>
                <span className="text-[15px] font-semibold text-[var(--owner-accent)]">
                  {open ? "Less" : "More"}
                </span>
              </button>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Metric
                  label="Products"
                  value={row.thisWeek.productsSold}
                  prior={row.priorWeek.productsSold}
                />
                <Metric
                  label="Rebooked"
                  value={row.thisWeek.clientsRebooked}
                  prior={row.priorWeek.clientsRebooked}
                />
                <Metric
                  label="Videos"
                  value={row.thisWeek.videosMade}
                  prior={row.priorWeek.videosMade}
                />
              </div>
              {open ? (
                <div className="mt-3 space-y-3 border-t border-[var(--owner-border)] pt-3">
                  {row.barber.notes ? (
                    <p className="text-[15px] text-[var(--owner-muted)]">{row.barber.notes}</p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/owner/performance/${row.barber.id}`}
                      className="flex h-12 items-center rounded-2xl bg-[var(--owner-accent)] px-4 text-[15px] font-semibold text-white"
                    >
                      Open profile
                    </Link>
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
                    <div className="rounded-2xl bg-[var(--owner-soft)] px-3 py-2 text-[15px]">
                      <p className="font-semibold text-[var(--owner-accent)]">Coaching</p>
                      {row.coaching.map((c) => (
                        <div key={c.id} className="mt-1 text-[var(--owner-muted-2)]">
                          <p>{c.note}</p>
                          {c.goal ? <p>Goal: {c.goal}</p> : null}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}
