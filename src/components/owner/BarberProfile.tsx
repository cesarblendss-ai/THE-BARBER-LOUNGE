"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { formatPct, type RateResult } from "@/lib/owner-os/metrics";
import type { BarberRosterEntry, CoachingNote } from "@/lib/owner-os/types";

type Agg = {
  productsSold: number | null;
  clientsRebooked: number | null;
  videosMade: number | null;
  eligibleCompletedVisits: number | null;
  rebook: RateResult;
  retention: RateResult;
  offer: RateResult;
};

type Payload = {
  owner: string;
  isDemo: boolean;
  weekStart: string;
  barber: BarberRosterEntry;
  thisWeek: Agg;
  priorWeek: Agg;
  coaching: CoachingNote[];
  latestImportAt: string | null;
};

function fmt(n: number | null): string {
  return n == null ? "—" : String(n);
}

export function BarberProfile({ barberId }: { barberId: string }) {
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch(`/api/owner/performance?barberId=${encodeURIComponent(barberId)}`)
      .then(async (res) => {
        if (res.status === 401) {
          router.replace("/owner/login");
          return;
        }
        if (res.status === 404) {
          setError("Barber not found");
          return;
        }
        const json = (await res.json()) as Payload & { error?: string };
        if (!res.ok) setError(json.error ?? "Failed");
        else setData(json);
      })
      .catch(() => setError("Failed to load"));
  }, [barberId, router]);

  if (error) return <p className="text-[17px] underline">{error}</p>;
  if (!data) return <p className="text-[17px] text-[var(--owner-muted)]">Loading profile…</p>;

  return (
    <div className="space-y-5">
      <div>
        <Link href="/owner/performance" className="text-[15px] font-semibold text-[var(--owner-accent)]">
          ← Performance
        </Link>
        <h1 className="mt-2 text-4xl font-bold tracking-tight">{data.barber.shortName}</h1>
        <p className="mt-1 text-[17px] text-[var(--owner-muted)]">
          {data.barber.displayName}
          {data.isDemo ? " · DEMO" : ""}
        </p>
        {data.barber.notes ? (
          <p className="mt-2 text-[15px] text-[var(--owner-muted)]">{data.barber.notes}</p>
        ) : null}
      </div>

      <p className="text-[15px] text-[var(--owner-muted)]">
        Week of {data.weekStart}
        {data.latestImportAt
          ? ` · last import ${new Date(data.latestImportAt).toLocaleString("en-US", { timeZone: "America/Los_Angeles" })}`
          : " · no confirmed import"}
      </p>

      <section className="grid grid-cols-3 gap-2">
        <div className="rounded-[22px] bg-[var(--owner-accent)] p-3 text-white">
          <p className="text-[12px] text-white/80">Products</p>
          <p className="mt-1 text-2xl font-bold">{fmt(data.thisWeek.productsSold)}</p>
          <p className="text-[12px] text-white/70">prior {fmt(data.priorWeek.productsSold)}</p>
        </div>
        <div className="rounded-[22px] bg-white p-3">
          <p className="text-[12px] text-[var(--owner-muted)]">Clients rebooked</p>
          <p className="mt-1 text-2xl font-bold text-[var(--owner-accent)]">
            {fmt(data.thisWeek.clientsRebooked)}
          </p>
          <p className="text-[12px] text-[var(--owner-muted)]">
            prior {fmt(data.priorWeek.clientsRebooked)}
          </p>
        </div>
        <div className="rounded-[22px] bg-white p-3">
          <p className="text-[12px] text-[var(--owner-muted)]">Videos</p>
          <p className="mt-1 text-2xl font-bold text-[var(--owner-accent)]">
            {fmt(data.thisWeek.videosMade)}
          </p>
          <p className="text-[12px] text-[var(--owner-muted)]">
            prior {fmt(data.priorWeek.videosMade)}
          </p>
        </div>
      </section>

      <section className="rounded-[28px] bg-white p-5 space-y-3">
        <h2 className="text-xl font-bold">Rates (sourced — not inventable)</h2>
        <p className="text-[15px] text-[var(--owner-muted)]">
          Rebook ≠ retention. Rebook = confirmed next before leaving / eligible completed. Retention =
          matured first-time cohort return only. Null = unknown, not zero.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-[var(--owner-soft)] px-3 py-3">
            <p className="text-[13px] text-[var(--owner-muted)]">Rebook %</p>
            <p className="text-xl font-bold text-[var(--owner-accent)]">
              {formatPct(data.thisWeek.rebook)}
            </p>
            <p className="text-[12px] text-[var(--owner-muted)]">
              {data.thisWeek.rebook.unavailableReason ??
                `${data.thisWeek.rebook.numerator}/${data.thisWeek.rebook.denominator}`}
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--owner-soft)] px-3 py-3">
            <p className="text-[13px] text-[var(--owner-muted)]">Offer %</p>
            <p className="text-xl font-bold text-[var(--owner-accent)]">
              {formatPct(data.thisWeek.offer)}
            </p>
            <p className="text-[12px] text-[var(--owner-muted)]">
              {data.thisWeek.offer.unavailableReason ??
                `${data.thisWeek.offer.numerator}/${data.thisWeek.offer.denominator}`}
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--owner-soft)] px-3 py-3">
            <p className="text-[13px] text-[var(--owner-muted)]">30d retention</p>
            <p className="text-xl font-bold text-[var(--owner-accent)]">
              {formatPct(data.thisWeek.retention)}
            </p>
            <p className="text-[12px] text-[var(--owner-muted)]">
              {data.thisWeek.retention.unavailableReason ??
                `${data.thisWeek.retention.numerator}/${data.thisWeek.retention.denominator}`}
            </p>
          </div>
        </div>
        <p className="text-[15px] text-[var(--owner-muted)]">
          Visits this week: {fmt(data.thisWeek.eligibleCompletedVisits)}
        </p>
      </section>

      <section className="rounded-[28px] bg-white p-5 space-y-3">
        <h2 className="text-xl font-bold">Coaching history</h2>
        {data.coaching.length === 0 ? (
          <p className="text-[17px] text-[var(--owner-muted)]">No coaching notes yet for your scope.</p>
        ) : (
          data.coaching.map((c) => (
            <article key={c.id} className="rounded-2xl bg-[var(--owner-soft)] px-3 py-3">
              <p className="text-[13px] text-[var(--owner-muted)]">Week of {c.weekStart}</p>
              <p className="mt-1 text-[17px]">{c.note}</p>
              {c.goal ? <p className="mt-1 text-[15px] text-[var(--owner-muted-2)]">Goal: {c.goal}</p> : null}
              {c.ownerSupport ? (
                <p className="text-[15px] text-[var(--owner-muted-2)]">Support: {c.ownerSupport}</p>
              ) : null}
            </article>
          ))
        )}
        <Link
          href={`/owner/assistant?q=${encodeURIComponent(`Draft a coaching plan for ${data.barber.shortName} on rebooking.`)}`}
          className="flex h-14 items-center justify-center rounded-2xl bg-[var(--owner-accent)] text-[17px] font-semibold text-white"
        >
          Draft coaching with AI
        </Link>
      </section>
    </div>
  );
}
