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

function Checklist({
  title,
  empty,
  tasks,
  onUpdated,
}: {
  title: string;
  empty: string;
  tasks: OwnerTask[];
  onUpdated: () => void;
}) {
  return (
    <section>
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="text-xl font-bold">{title}</h2>
        <span className="text-[15px] text-[var(--owner-muted)]">{tasks.length}</span>
      </div>
      <div className="space-y-3">
        {tasks.length === 0 ? (
          <p className="rounded-3xl bg-white px-4 py-5 text-[17px] text-[var(--owner-muted)]">
            {empty}
          </p>
        ) : (
          tasks.map((t) => <TaskCard key={t.id} task={t} onUpdated={onUpdated} />)
        )}
      </div>
    </section>
  );
}

export function OwnerHome() {
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);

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
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <p className="text-[17px] underline">{error}</p>;
  if (!data) return <p className="text-[17px] text-[var(--owner-muted)]">Loading today…</p>;

  const pendingCount = data.home.overdue.length + data.home.today.length;
  const focus =
    data.owner === "cesar"
      ? "Marketing, content, recruiting, systems, towels, private owner work."
      : "Opening/closing, floor standards, coaching, retention, rebooking.";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Today</h1>
        <p className="mt-2 text-[17px] text-[var(--owner-muted)]">
          Work the list from the top. {focus}
        </p>
      </div>

      {data.isDemo ? (
        <p className="rounded-2xl bg-[var(--owner-soft)] px-4 py-3 text-[15px] text-[var(--owner-accent)]">
          DEMO — sample tasks only. Not production shop data.
        </p>
      ) : null}

      <section className="rounded-[28px] bg-[var(--owner-accent)] p-5 text-white">
        <p className="text-[17px] text-white/80">Priority</p>
        <p className="mt-2 text-4xl font-bold tracking-tight">{pendingCount}</p>
        <p className="mt-2 text-[17px] text-white/90">
          {pendingCount === 1
            ? "1 pending or overdue responsibility"
            : `${pendingCount} pending or overdue responsibilities`}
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
          {[...data.home.overdue, ...data.home.today].slice(0, 3).length === 0 ? (
            <p className="rounded-3xl bg-white px-4 py-5 text-[17px] text-[var(--owner-muted)]">
              Nothing queued — ask AI or open Pipelines.
            </p>
          ) : (
            [...data.home.overdue, ...data.home.today].slice(0, 3).map((t) => (
              <TaskCard key={`top-${t.id}`} task={t} onUpdated={() => void load()} />
            ))
          )}
        </div>
      </section>

      <Checklist
        title="Overdue"
        empty="Nothing overdue."
        tasks={data.home.overdue}
        onUpdated={() => void load()}
      />
      <Checklist
        title="Today's responsibilities"
        empty="No open items due today."
        tasks={data.home.today}
        onUpdated={() => void load()}
      />
      <Checklist
        title="Blocked"
        empty="No blocked items."
        tasks={data.home.blocked}
        onUpdated={() => void load()}
      />
      <Checklist
        title="Upcoming deadlines"
        empty="No upcoming due items."
        tasks={data.home.nextDue}
        onUpdated={() => void load()}
      />
      <Checklist
        title="Weekly owner commitments"
        empty="No open week items."
        tasks={data.home.weekToDateOpen}
        onUpdated={() => void load()}
      />
      <Checklist
        title="Done this week"
        empty="Nothing completed this week yet."
        tasks={data.home.doneThisWeek}
        onUpdated={() => void load()}
      />
    </div>
  );
}
