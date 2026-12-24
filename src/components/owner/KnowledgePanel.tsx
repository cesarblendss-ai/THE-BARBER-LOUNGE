"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Fact = {
  id: string;
  stableKey: string;
  label: string;
  value: unknown;
  verificationState: string;
  sourceKind: string;
  notes?: string | null;
  category: string;
};

type Decision = {
  id: string;
  title: string;
  category: string;
  status: string;
  hypothesis: string | null;
  expectedTarget: string | null;
  layer: string;
};

type MetricPolicy = {
  retentionHorizonDays: number | null;
  retentionHorizonApprovedBy: string | null;
  notes?: string | null;
};

export function KnowledgePanel() {
  const router = useRouter();
  const [facts, setFacts] = useState<Fact[]>([]);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [policy, setPolicy] = useState<MetricPolicy | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [horizon, setHorizon] = useState("30");

  const load = useCallback(async () => {
    const res = await fetch("/api/owner/knowledge");
    if (res.status === 401) {
      router.replace("/owner/login");
      return;
    }
    const data = (await res.json()) as {
      facts?: Fact[];
      decisions?: Decision[];
      metricPolicy?: MetricPolicy;
    };
    setFacts(data.facts ?? []);
    setDecisions(data.decisions ?? []);
    setPolicy(data.metricPolicy ?? null);
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function post(body: Record<string, unknown>) {
    setMsg(null);
    const res = await fetch("/api/owner/knowledge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as { error?: string; added?: number; experimentDrafts?: number };
    if (!res.ok) {
      setMsg(data.error ?? "Failed");
      return;
    }
    if (body.action === "import_seed") {
      setMsg(`Seed preview: ${data.added ?? 0} added · ${data.experimentDrafts ?? 0} experiments`);
    } else {
      setMsg("Saved");
    }
    await load();
  }

  const proposed = facts.filter((f) => f.verificationState === "proposed");
  const accepted = facts.filter(
    (f) => f.verificationState === "accepted" || f.verificationState === "corrected",
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Knowledge</h1>
        <p className="mt-2 text-[17px] text-[var(--owner-muted)]">
          Review proposed facts before they enter the assistant. Observations ≠ verified metrics.
        </p>
      </div>

      <section className="rounded-[28px] bg-white p-5 space-y-3">
        <h2 className="text-xl font-bold">Seed & policy</h2>
        <p className="text-[15px] text-[var(--owner-muted)]">
          Retention horizon:{" "}
          {policy?.retentionHorizonDays != null
            ? `${policy.retentionHorizonDays}d (approved by ${policy.retentionHorizonApprovedBy})`
            : "not approved — mature retention blocked"}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void post({ action: "import_seed" })}
            className="h-12 rounded-2xl bg-[var(--owner-accent)] px-4 text-[17px] font-semibold text-white"
          >
            Import knowledge seed (preview)
          </button>
          <input
            value={horizon}
            onChange={(e) => setHorizon(e.target.value)}
            className="h-12 w-20 rounded-2xl bg-[var(--owner-input)] px-3 text-[17px]"
            aria-label="Retention horizon days"
          />
          <button
            type="button"
            onClick={() =>
              void post({
                action: "approve_retention_horizon",
                retentionHorizonDays: Number(horizon),
              })
            }
            className="h-12 rounded-2xl border border-black/10 px-4 text-[17px] font-semibold"
          >
            Approve horizon
          </button>
        </div>
        {msg ? <p className="text-[15px] text-[var(--owner-accent)]">{msg}</p> : null}
      </section>

      <section className="rounded-[28px] bg-white p-5 space-y-3">
        <h2 className="text-xl font-bold">Inbox — proposed ({proposed.length})</h2>
        {proposed.length === 0 ? (
          <p className="text-[17px] text-[var(--owner-muted)]">Nothing pending.</p>
        ) : (
          <ul className="space-y-3">
            {proposed.map((f) => (
              <li key={f.id} className="rounded-2xl bg-[var(--owner-bg)] p-3">
                <p className="font-semibold">{f.label}</p>
                <p className="text-[15px] text-[var(--owner-muted)]">
                  {f.sourceKind} · {String(f.value)}
                </p>
                {f.notes ? (
                  <p className="mt-1 text-[13px] text-[var(--owner-muted-2)]">{f.notes}</p>
                ) : null}
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="h-10 rounded-xl bg-[var(--owner-accent)] px-3 text-[15px] font-semibold text-white"
                    onClick={() =>
                      void post({ action: "decide_fact", factId: f.id, decision: "accepted" })
                    }
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className="h-10 rounded-xl border border-black/10 px-3 text-[15px] font-semibold"
                    onClick={() =>
                      void post({ action: "decide_fact", factId: f.id, decision: "rejected" })
                    }
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-[28px] bg-white p-5 space-y-3">
        <h2 className="text-xl font-bold">Paste meeting note</h2>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={4}
          placeholder="Paste approved meeting notes — no passwords or client PII"
          className="w-full rounded-2xl bg-[var(--owner-input)] p-3 text-[17px]"
        />
        <button
          type="button"
          onClick={() => void post({ action: "extract_note", text: note })}
          className="h-12 rounded-2xl border border-black/10 px-4 text-[17px] font-semibold"
        >
          Extract candidates for review
        </button>
      </section>

      <section className="rounded-[28px] bg-white p-5 space-y-3">
        <h2 className="text-xl font-bold">Recommendations ({decisions.length})</h2>
        <p className="text-[15px] text-[var(--owner-muted)]">
          Not automatic work — approve experiments separately.
        </p>
        <ul className="space-y-2 text-[15px]">
          {decisions.slice(0, 8).map((d) => (
            <li key={d.id}>
              <span className="font-semibold">{d.category}</span> · {d.title} · {d.status}
              {d.expectedTarget ? ` — target: ${d.expectedTarget}` : ""}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-[28px] bg-white p-5 space-y-2">
        <h2 className="text-xl font-bold">Accepted ({accepted.length})</h2>
        <ul className="space-y-1 text-[15px] text-[var(--owner-muted)]">
          {accepted.slice(0, 12).map((f) => (
            <li key={f.id}>
              {f.label}: {String(f.value)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
