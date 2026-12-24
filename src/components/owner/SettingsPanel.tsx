"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type ScheduleRow = {
  id: string;
  kind: string;
  label: string;
  cadenceLabel: string;
  enabled: boolean;
  paused?: boolean;
  nextRunAt?: string | null;
  lastRunAt?: string | null;
  lastError?: string | null;
};

export function SettingsPanel() {
  const router = useRouter();
  const [meta, setMeta] = useState<{
    owner?: string;
    demoMode?: boolean;
    realAuthReady?: boolean;
    authBlocker?: string | null;
  } | null>(null);
  const [jobMsg, setJobMsg] = useState<string | null>(null);
  const [runs, setRuns] = useState<
    Array<{
      id: string;
      agent: string;
      state: string;
      trigger?: string;
      outputSummary?: string | null;
      error?: string | null;
    }>
  >([]);
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [heartbeat, setHeartbeat] = useState<string | null>(null);

  async function refreshJobs() {
    const res = await fetch("/api/owner/jobs");
    if (res.status === 401) {
      router.replace("/owner/login");
      return;
    }
    const data = (await res.json()) as {
      runs?: typeof runs;
      schedules?: ScheduleRow[];
      schedulerNote?: string;
      workerHeartbeatAt?: string | null;
    };
    setRuns(data.runs ?? []);
    setSchedules(data.schedules ?? []);
    setNote(data.schedulerNote ?? null);
    setHeartbeat(data.workerHeartbeatAt ?? null);
  }

  useEffect(() => {
    void fetch("/api/owner/auth")
      .then((r) => r.json())
      .then(setMeta)
      .catch(() => undefined);
    void refreshJobs().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only refresh
  }, [router]);

  async function postJob(job: string) {
    setJobMsg(null);
    const res = await fetch("/api/owner/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ job }),
    });
    const data = (await res.json()) as {
      error?: string;
      run?: { outputSummary?: string; state?: string; error?: string };
      ran?: Array<{ outputSummary?: string; state?: string }>;
    };
    if (!res.ok) {
      setJobMsg(data.error ?? "Failed");
      return;
    }
    if (data.ran) {
      setJobMsg(`Tick: ${data.ran.length} run(s) · ${data.ran.map((r) => r.state).join(", ")}`);
    } else {
      setJobMsg(data.run?.outputSummary ?? data.run?.state ?? data.run?.error ?? "Done");
    }
    await refreshJobs();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Settings</h1>
        <p className="mt-2 text-[17px] text-[var(--owner-muted)]">
          Identity, agents, connectors, costs — no secrets in the browser
        </p>
      </div>

      <section className="rounded-[28px] bg-white p-5 space-y-2">
        <h2 className="text-xl font-bold">Signed-in owner</h2>
        <p className="text-[17px]">{meta?.owner ?? "…"}</p>
        <p className="text-[15px] text-[var(--owner-muted)]">
          Demo mode: {meta?.demoMode ? "yes" : "no"} · Real auth ready:{" "}
          {meta?.realAuthReady ? "yes" : "no"}
        </p>
        {meta?.authBlocker ? (
          <p className="text-[15px] text-[var(--owner-muted-2)]">{meta.authBlocker}</p>
        ) : null}
      </section>

      <section className="rounded-[28px] bg-white p-5 space-y-3">
        <h2 className="text-xl font-bold">Agents & schedules</h2>
        <p className="text-[17px] text-[var(--owner-muted)]">
          {note ??
            "Local durable schedules persist in the store. Production Vercel cron is a deploy blocker."}
        </p>
        <p className="text-[15px] text-[var(--owner-muted-2)]">
          Worker heartbeat:{" "}
          {heartbeat
            ? new Date(heartbeat).toLocaleString("en-US", { timeZone: "America/Los_Angeles" })
            : "none — not green until tick/worker runs"}
        </p>
        <ul className="space-y-2 text-[15px]">
          {schedules.map((s) => (
            <li key={s.id} className="rounded-2xl bg-[var(--owner-bg)] px-3 py-2">
              <div className="font-semibold">{s.label}</div>
              <div className="text-[var(--owner-muted)]">{s.cadenceLabel}</div>
              <div className="text-[var(--owner-muted-2)]">
                {s.enabled && !s.paused ? "enabled" : "paused"} · next{" "}
                {s.nextRunAt ? new Date(s.nextRunAt).toLocaleString() : "—"}
                {s.lastError ? ` · last error: ${s.lastError}` : ""}
              </div>
            </li>
          ))}
        </ul>
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void postJob("tick_schedules")}
            className="flex h-14 items-center justify-center rounded-2xl bg-[var(--owner-accent)] text-[17px] font-semibold text-white"
          >
            Tick due schedules
          </button>
          <button
            type="button"
            onClick={() => void postJob("daily_review")}
            className="flex h-14 items-center justify-center rounded-2xl bg-black text-[17px] font-semibold text-white"
          >
            Run daily review now
          </button>
          <button
            type="button"
            onClick={() => void postJob("overdue_scan")}
            className="flex h-14 items-center justify-center rounded-2xl border border-black/10 text-[17px] font-semibold"
          >
            Run overdue scan
          </button>
          <button
            type="button"
            onClick={() => void postJob("weekly_performance")}
            className="flex h-14 items-center justify-center rounded-2xl border border-black/10 text-[17px] font-semibold"
          >
            Run weekly performance
          </button>
        </div>
        {jobMsg ? <p className="text-[15px] text-[var(--owner-accent)]">{jobMsg}</p> : null}
        <ul className="space-y-2 text-[15px] text-[var(--owner-muted)]">
          {runs.slice(0, 8).map((r) => (
            <li key={r.id}>
              {r.agent} · {r.trigger ?? "?"} · {r.state}
              {r.outputSummary ? ` — ${r.outputSummary}` : ""}
              {r.error ? ` — ERR ${r.error}` : ""}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-[28px] bg-white p-5 space-y-2">
        <h2 className="text-xl font-bold">Data sources</h2>
        <p className="text-[17px] text-[var(--owner-muted)]">
          Manual Booksy/Dot aggregate CSV via Import. No Booksy password automation. No client PII
          in AI context.
        </p>
      </section>

      <section className="rounded-[28px] bg-white p-5 space-y-2">
        <h2 className="text-xl font-bold">AI cost controls</h2>
        <p className="text-[17px] text-[var(--owner-muted)]">
          Set <code>OPENAI_API_KEY</code> server-side only when Cesar approves spend. Optional{" "}
          <code>OWNER_OS_OPENAI_MODEL</code>. Without a key, assistant stays simulated.
        </p>
      </section>

      <section className="rounded-[28px] bg-white p-5 space-y-2">
        <h2 className="text-xl font-bold">Install on phone (PWA)</h2>
        <p className="text-[17px] text-[var(--owner-muted)]">
          Open Owner OS in Safari (iPhone) or Chrome (Android) → Share / menu →{" "}
          <strong>Add to Home Screen</strong>. Opens standalone. Owner routes and chats are{" "}
          <strong>not</strong> cached offline — network required for writes.
        </p>
        <p className="text-[15px] text-[var(--owner-muted)]">
          Use HTTPS on a real device when auth is ready. Demo stays on localhost / preview only.
        </p>
      </section>
    </div>
  );
}
