"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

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
    Array<{ id: string; agent: string; state: string; outputSummary?: string | null }>
  >([]);

  useEffect(() => {
    void fetch("/api/owner/auth")
      .then((r) => r.json())
      .then(setMeta)
      .catch(() => undefined);
    void fetch("/api/owner/jobs")
      .then(async (r) => {
        if (r.status === 401) router.replace("/owner/login");
        const data = (await r.json()) as { runs?: typeof runs };
        setRuns(data.runs ?? []);
      })
      .catch(() => undefined);
  }, [router]);

  async function runDaily() {
    setJobMsg(null);
    const res = await fetch("/api/owner/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ job: "daily_review" }),
    });
    const data = (await res.json()) as {
      error?: string;
      run?: { outputSummary?: string; state?: string };
    };
    if (!res.ok) {
      setJobMsg(data.error ?? "Failed");
      return;
    }
    setJobMsg(data.run?.outputSummary ?? data.run?.state ?? "Done");
    const jobs = await fetch("/api/owner/jobs").then((r) => r.json());
    setRuns(jobs.runs ?? []);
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
          Durable cron/queue is a blocker until configured on deploy. Local: Run now.
        </p>
        <button
          type="button"
          onClick={() => void runDaily()}
          className="flex h-14 w-full items-center justify-center rounded-2xl bg-[var(--owner-accent)] text-[17px] font-semibold text-white"
        >
          Run daily review now
        </button>
        {jobMsg ? <p className="text-[15px] text-[var(--owner-accent)]">{jobMsg}</p> : null}
        <ul className="space-y-2 text-[15px] text-[var(--owner-muted)]">
          {runs.slice(0, 5).map((r) => (
            <li key={r.id}>
              {r.agent} · {r.state}
              {r.outputSummary ? ` — ${r.outputSummary}` : ""}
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
