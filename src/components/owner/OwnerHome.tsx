"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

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

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-8">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-serif text-xl text-white">{title}</h2>
        <span className="text-xs text-white/40">{count}</span>
      </div>
      <div className="space-y-3">{children}</div>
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

  async function signOut() {
    await fetch("/api/owner/auth", { method: "DELETE" });
    router.replace("/owner/login");
    router.refresh();
  }

  if (error) {
    return <p className="text-sm text-red-300">{error}</p>;
  }

  if (!data) {
    return <p className="text-sm text-white/50">Loading today…</p>;
  }

  const empty = (label: string) => (
    <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-sm text-white/40">
      {label}
    </p>
  );

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl text-white">Today</h1>
          <p className="mt-1 text-sm text-white/50">
            {data.owner === "cesar" ? "Growth · content · recruiting · systems" : "Ops · retention · floor"}
            {data.isDemo ? " · DEMO DATA" : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="text-[11px] font-semibold uppercase tracking-wider text-white/45 hover:text-white"
        >
          Sign out
        </button>
      </div>

      {data.isDemo ? (
        <div className="mt-4 rounded-xl border border-[#C9A86C]/35 bg-[#C9A86C]/10 px-4 py-3 text-sm text-[#E8D5A3]">
          Demo mode — sample tasks and metrics only. Not production shop data.
        </div>
      ) : null}

      <Section title="Overdue" count={data.home.overdue.length}>
        {data.home.overdue.length
          ? data.home.overdue.map((t) => <TaskCard key={t.id} task={t} onUpdated={() => void load()} />)
          : empty("Nothing overdue")}
      </Section>

      <Section title="Due today" count={data.home.today.length}>
        {data.home.today.length
          ? data.home.today.map((t) => <TaskCard key={t.id} task={t} onUpdated={() => void load()} />)
          : empty("No open items due today")}
      </Section>

      <Section title="Blocked" count={data.home.blocked.length}>
        {data.home.blocked.length
          ? data.home.blocked.map((t) => <TaskCard key={t.id} task={t} onUpdated={() => void load()} />)
          : empty("No blocked items")}
      </Section>

      <Section title="Next due" count={data.home.nextDue.length}>
        {data.home.nextDue.length
          ? data.home.nextDue.map((t) => <TaskCard key={t.id} task={t} onUpdated={() => void load()} />)
          : empty("No upcoming due items")}
      </Section>

      <Section title="Week to date (open)" count={data.home.weekToDateOpen.length}>
        {data.home.weekToDateOpen.length
          ? data.home.weekToDateOpen.map((t) => (
              <TaskCard key={t.id} task={t} onUpdated={() => void load()} />
            ))
          : empty("No open week items")}
      </Section>

      <Section title="Done this week" count={data.home.doneThisWeek.length}>
        {data.home.doneThisWeek.length
          ? data.home.doneThisWeek.map((t) => (
              <TaskCard key={t.id} task={t} onUpdated={() => void load()} />
            ))
          : empty("Nothing completed this week yet")}
      </Section>
    </div>
  );
}
