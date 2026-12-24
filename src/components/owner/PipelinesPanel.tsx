"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import type { ContentItem, ContentStage, RecruitLead, RecruitStage } from "@/lib/owner-os/types";

const CONTENT_STAGES: ContentStage[] = [
  "idea",
  "footage_received",
  "edit",
  "approved",
  "scheduled",
  "published",
];

const RECRUIT_STAGES: RecruitStage[] = [
  "lead",
  "contacted",
  "interview",
  "fit_confirmed",
  "agreement",
];

type Payload = {
  owner: string;
  isDemo: boolean;
  content: ContentItem[];
  recruits: RecruitLead[];
};

export function PipelinesPanel() {
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [name, setName] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/owner/pipelines");
    if (res.status === 401) {
      router.replace("/owner/login");
      return;
    }
    const json = (await res.json()) as Payload & { error?: string };
    if (!res.ok) setError(json.error ?? "Failed");
    else setData(json);
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function patch(kind: "content" | "recruit", id: string, stage: string) {
    await fetch("/api/owner/pipelines", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, id, stage, note: `Moved to ${stage}` }),
    });
    await load();
  }

  async function create(kind: "content" | "recruit") {
    const body =
      kind === "content"
        ? { kind, title }
        : { kind, name };
    await fetch("/api/owner/pipelines", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setTitle("");
    setName("");
    await load();
  }

  if (error) return <p className="text-sm text-red-300">{error}</p>;
  if (!data) return <p className="text-sm text-white/50">Loading pipelines…</p>;

  return (
    <div>
      <h1 className="font-serif text-3xl text-white">Pipelines</h1>
      <p className="mt-1 text-sm text-white/50">
        Content + recruiting · no auto-messages · no fake social metrics
        {data.isDemo ? " · DEMO" : ""}
      </p>

      <section className="mt-8">
        <h2 className="font-serif text-xl text-white">Content</h2>
        <p className="mt-1 text-xs text-white/40">
          idea → footage → edit → approved → scheduled → published (+ inquiry/booking when known)
        </p>
        <div className="mt-3 flex gap-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New idea title"
            className="flex-1 rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
          />
          <button
            type="button"
            onClick={() => void create("content")}
            className="rounded-lg bg-[#C9A86C] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#1a140c]"
          >
            Add
          </button>
        </div>
        <div className="mt-4 space-y-3">
          {data.content.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-sm text-white/40">
              No content items yet
            </p>
          ) : (
            data.content.map((c) => (
              <article key={c.id} className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                <p className="font-medium text-white">{c.title}</p>
                <p className="mt-1 text-[11px] text-white/40">
                  {c.source} · inquiries {c.inquiryCount ?? "—"} · bookings {c.bookingCount ?? "—"}
                </p>
                <select
                  value={c.stage}
                  onChange={(e) => void patch("content", c.id, e.target.value)}
                  className="mt-2 rounded-md border border-white/15 bg-black/50 px-2 py-1.5 text-xs text-white"
                >
                  {CONTENT_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </article>
            ))
          )}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="font-serif text-xl text-white">Recruiting</h2>
        <p className="mt-1 text-xs text-white/40">
          lead → contacted → interview → fit confirmed → agreement · outreach is log-only
        </p>
        <div className="mt-3 flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Lead name"
            className="flex-1 rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
          />
          <button
            type="button"
            onClick={() => void create("recruit")}
            className="rounded-lg bg-[#C9A86C] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#1a140c]"
          >
            Add
          </button>
        </div>
        <div className="mt-4 space-y-3">
          {data.recruits.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-sm text-white/40">
              No recruiting leads yet
            </p>
          ) : (
            data.recruits.map((r) => (
              <article key={r.id} className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                <p className="font-medium text-white">{r.name}</p>
                {r.notes ? <p className="mt-1 text-xs text-white/45">{r.notes}</p> : null}
                <select
                  value={r.stage}
                  onChange={(e) => void patch("recruit", r.id, e.target.value)}
                  className="mt-2 rounded-md border border-white/15 bg-black/50 px-2 py-1.5 text-xs text-white"
                >
                  {RECRUIT_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
