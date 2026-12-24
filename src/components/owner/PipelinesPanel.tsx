"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import type { ContentItem, ContentStage, RecruitLead, RecruitStage } from "@/lib/owner-os/types";

const CONTENT_STAGES: { value: ContentStage; label: string }[] = [
  { value: "idea", label: "Idea" },
  { value: "footage_received", label: "Recorded" },
  { value: "edit", label: "Editing" },
  { value: "approved", label: "Approved" },
  { value: "scheduled", label: "Scheduled" },
  { value: "published", label: "Published" },
];

const RECRUIT_STAGES: { value: RecruitStage; label: string }[] = [
  { value: "lead", label: "Prospect" },
  { value: "contacted", label: "Contacted" },
  { value: "interview", label: "Interview" },
  { value: "fit_confirmed", label: "Qualified" },
  { value: "agreement", label: "Agreement" },
];

type Payload = {
  owner: string;
  isDemo: boolean;
  content: ContentItem[];
  recruits: RecruitLead[];
};

export function PipelinesPanel() {
  const router = useRouter();
  const [tab, setTab] = useState<"content" | "recruit">("content");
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
    await fetch("/api/owner/pipelines", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(kind === "content" ? { kind, title } : { kind, name }),
    });
    setTitle("");
    setName("");
    await load();
  }

  if (error) return <p className="text-[17px] underline">{error}</p>;
  if (!data) return <p className="text-[17px] text-[var(--owner-muted)]">Loading pipelines…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Pipelines</h1>
        <p className="mt-2 text-[17px] text-[var(--owner-muted)]">
          Content + recruiting · no auto-messages
          {data.isDemo ? " · DEMO" : ""}
        </p>
      </div>

      <div className="flex rounded-2xl bg-white p-1">
        {(["content", "recruit"] as const).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex h-12 flex-1 items-center justify-center rounded-xl text-[17px] font-semibold ${
              tab === id
                ? "bg-[var(--owner-soft)] text-[var(--owner-accent)]"
                : "text-[var(--owner-muted)]"
            }`}
          >
            {id === "content" ? "Content" : "Recruitment"}
          </button>
        ))}
      </div>

      {tab === "content" ? (
        <section className="space-y-3">
          <div className="flex gap-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="New idea title"
              className="h-12 flex-1 rounded-2xl bg-white px-3 text-[17px]"
            />
            <button
              type="button"
              onClick={() => void create("content")}
              className="flex h-12 items-center rounded-2xl bg-[var(--owner-accent)] px-4 text-[17px] font-semibold text-white"
            >
              Add
            </button>
          </div>
          {data.content.length === 0 ? (
            <p className="rounded-3xl bg-white px-4 py-5 text-[17px] text-[var(--owner-muted)]">
              No content items yet.
            </p>
          ) : (
            data.content.map((c) => (
              <article key={c.id} className="rounded-[28px] bg-white p-4">
                <p className="text-lg font-semibold">{c.title}</p>
                <p className="mt-1 text-[15px] text-[var(--owner-muted)]">
                  {c.source} · inquiries {c.inquiryCount ?? "—"} · bookings {c.bookingCount ?? "—"}
                  {c.nextFollowUpAt
                    ? ` · follow-up ${new Date(c.nextFollowUpAt).toLocaleDateString()}`
                    : ""}
                </p>
                <select
                  value={c.stage}
                  onChange={(e) => void patch("content", c.id, e.target.value)}
                  className="mt-3 h-12 w-full rounded-2xl bg-[var(--owner-input)] px-3 text-[17px]"
                >
                  {CONTENT_STAGES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </article>
            ))
          )}
        </section>
      ) : (
        <section className="space-y-3">
          <div className="flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Prospect name"
              className="h-12 flex-1 rounded-2xl bg-white px-3 text-[17px]"
            />
            <button
              type="button"
              onClick={() => void create("recruit")}
              className="flex h-12 items-center rounded-2xl bg-[var(--owner-accent)] px-4 text-[17px] font-semibold text-white"
            >
              Add
            </button>
          </div>
          {data.recruits.length === 0 ? (
            <p className="rounded-3xl bg-white px-4 py-5 text-[17px] text-[var(--owner-muted)]">
              No recruiting leads yet.
            </p>
          ) : (
            data.recruits.map((r) => (
              <article key={r.id} className="rounded-[28px] bg-white p-4">
                <p className="text-lg font-semibold">{r.name}</p>
                {r.notes ? (
                  <p className="mt-1 text-[15px] text-[var(--owner-muted)]">{r.notes}</p>
                ) : null}
                <select
                  value={r.stage}
                  onChange={(e) => void patch("recruit", r.id, e.target.value)}
                  className="mt-3 h-12 w-full rounded-2xl bg-[var(--owner-input)] px-3 text-[17px]"
                >
                  {RECRUIT_STAGES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </article>
            ))
          )}
        </section>
      )}
    </div>
  );
}
