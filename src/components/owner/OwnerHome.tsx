"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { TaskCard } from "@/components/owner/TaskCard";
import type { OwnerId, OwnerTask } from "@/lib/owner-os/types";

type HomeBundle = {
  today: OwnerTask[];
  overdue: OwnerTask[];
  weekToDateOpen: OwnerTask[];
  nextDue: OwnerTask[];
  doneThisWeek: OwnerTask[];
  blocked: OwnerTask[];
};

type Payload = {
  owner: OwnerId;
  isDemo: boolean;
  home: HomeBundle;
};

type BriefPayload = {
  priorities: Array<{ id: string; title: string; why: string }>;
  metricsNote: string;
  knowledgeGaps: string[];
  workerStale: boolean;
};

export function OwnerHome() {
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [brief, setBrief] = useState<BriefPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showRest, setShowRest] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/owner/tasks");
    if (res.status === 401) {
      router.replace("/owner/login");
      return;
    }
    const json = (await res.json()) as Payload & { error?: string };
    if (!res.ok) {
      setError(json.error ?? "Failed to load");
      return;
    }
    setData(json);
    const briefRes = await fetch("/api/owner/brief");
    if (briefRes.ok) {
      const b = (await briefRes.json()) as { brief?: BriefPayload };
      setBrief(b.brief ?? null);
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <p className="text-[17px] underline">{error}</p>;
  if (!data) return <p className="text-[17px] text-[var(--owner-muted)]">Loading today…</p>;

  const queue = [...data.home.overdue, ...data.home.today];
  const top3 = queue.slice(0, 3);
  const topIds = new Set(top3.map((t) => t.id));
  const restOpen = [
    ...data.home.overdue,
    ...data.home.today,
    ...data.home.nextDue,
    ...data.home.weekToDateOpen,
  ].filter((t, i, arr) => !topIds.has(t.id) && arr.findIndex((x) => x.id === t.id) === i);
  const overdueCount = data.home.overdue.length;
  const focus =
    data.owner === "cesar"
      ? "Hit the next three. Recruit volume and reels live in Pipelines."
      : "Hit the next three. Floor + coaching first.";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Today</h1>
        <p className="mt-2 text-[17px] text-[var(--owner-muted)]">{focus}</p>
      </div>

      {data.isDemo ? (
        <p className="rounded-2xl bg-[var(--owner-soft)] px-4 py-3 text-[15px] text-[var(--owner-accent)]">
          DEMO — sample tasks only. Not production shop data.
        </p>
      ) : null}

      {brief ? (
        <section className="rounded-[28px] bg-white p-5 space-y-2">
          <p className="text-[15px] font-semibold text-[var(--owner-accent)]">Morning brief</p>
          <p className="text-[15px] text-[var(--owner-muted)]">{brief.metricsNote}</p>
          {brief.workerStale ? (
            <p className="text-[15px] text-[var(--owner-muted-2)]">
              Worker heartbeat stale or missing — schedules not confirmed green. Use Settings → Tick
              or <code>npm run owner-os:worker</code>.
            </p>
          ) : null}
          {brief.knowledgeGaps.length > 0 ? (
            <ul className="list-disc pl-5 text-[15px] text-[var(--owner-muted)]">
              {brief.knowledgeGaps.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
          ) : null}
          <Link href="/owner/knowledge" className="inline-block text-[15px] font-semibold text-[var(--owner-accent)]">
            Open knowledge inbox
          </Link>
        </section>
      ) : null}

      <section className="rounded-[28px] bg-[var(--owner-accent)] p-5 text-white">
        <p className="text-[17px] text-white/80">Priority</p>
        <p className="mt-2 text-4xl font-bold tracking-tight">{queue.length}</p>
        <p className="mt-2 text-[17px] text-white/90">
          {queue.length === 0
            ? "Clear — nothing due right now"
            : overdueCount > 0
              ? `${Math.min(3, queue.length)} up next · ${overdueCount} past due folded into the list`
              : `${queue.length} open today — work the top three`}
        </p>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <Link
            href="/owner/assistant?q=What%20should%20I%20do%20today%3F"
            className="flex h-14 items-center justify-center rounded-2xl bg-[var(--owner-accent-deep)] text-[17px] font-semibold text-white"
          >
            Ask AI what next
          </Link>
          <Link
            href="/owner/performance"
            className="flex h-14 items-center justify-center rounded-2xl bg-white/15 text-[17px] font-semibold text-white"
          >
            Open scorecard
          </Link>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-bold">Top 3 next actions</h2>
        <div className="space-y-3">
          {top3.length === 0 ? (
            <p className="rounded-3xl bg-white px-4 py-5 text-[17px] text-[var(--owner-muted)]">
              Nothing queued — ask AI or open Pipelines.
            </p>
          ) : (
            top3.map((t) => (
              <TaskCard key={`top-${t.id}`} task={t} onUpdated={() => void load()} />
            ))
          )}
        </div>
      </section>

      {data.home.blocked.length > 0 ? (
        <section>
          <h2 className="mb-3 text-xl font-bold">Needs a decision</h2>
          <div className="space-y-3">
            {data.home.blocked.map((t) => (
              <TaskCard key={`blk-${t.id}`} task={t} onUpdated={() => void load()} />
            ))}
          </div>
        </section>
      ) : null}

      {restOpen.length > 0 ? (
        <section>
          <button
            type="button"
            onClick={() => setShowRest((v) => !v)}
            className="flex h-12 w-full items-center justify-between rounded-2xl bg-white px-4 text-[17px] font-semibold text-[var(--owner-muted-2)]"
          >
            <span>{showRest ? "Hide the rest" : `Show the rest (${restOpen.length})`}</span>
            <span aria-hidden>{showRest ? "▴" : "▾"}</span>
          </button>
          {showRest ? (
            <div className="mt-3 space-y-3">
              {restOpen.map((t) => (
                <TaskCard key={`rest-${t.id}`} task={t} onUpdated={() => void load()} />
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {data.home.doneThisWeek.length > 0 ? (
        <p className="text-[15px] text-[var(--owner-muted)]">
          Done this week: {data.home.doneThisWeek.length}
        </p>
      ) : null}
    </div>
  );
}
