"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import type {
  ContentItem,
  ContentStage,
  RecruitLead,
  RecruitStage,
  RecruitWorkSetting,
} from "@/lib/owner-os/types";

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

type RosterEntry = { id: string; shortName: string };
type Payload = {
  owner: string;
  isDemo: boolean;
  content: ContentItem[];
  recruits: RecruitLead[];
  roster?: RosterEntry[];
  researchPrompt?: string;
  autoSendEnabled?: boolean;
  autoSendBlocker?: string;
};

function fmt(n: number | null | undefined): string {
  return n == null ? "—" : n.toLocaleString();
}

export function PipelinesPanel() {
  const router = useRouter();
  const [tab, setTab] = useState<"content" | "recruit">("recruit");
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [barberId, setBarberId] = useState("");
  const [name, setName] = useState("");
  const [priceBand, setPriceBand] = useState("$45");
  const [workSetting, setWorkSetting] = useState<RecruitWorkSetting>("garage");
  const [publicHandle, setPublicHandle] = useState("");
  const [csvText, setCsvText] = useState("");
  const [importNote, setImportNote] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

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

  const rosterMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const b of data?.roster ?? []) m.set(b.id, b.shortName);
    return m;
  }, [data?.roster]);

  const funnel = useMemo(() => {
    const recruits = data?.recruits ?? [];
    const contacted = recruits.filter((r) => r.stage !== "lead").length;
    const replied = recruits.filter((r) => r.replied).length;
    const closed = recruits.filter((r) => r.stage === "agreement").length;
    const withDraft = recruits.filter((r) => r.draftOutreach).length;
    return { total: recruits.length, contacted, replied, closed, withDraft };
  }, [data?.recruits]);

  async function copyText(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied("Copy failed — select manually");
    }
  }

  async function patch(kind: "content" | "recruit", id: string, stage: string) {
    await fetch("/api/owner/pipelines", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, id, stage, note: `Moved to ${stage}` }),
    });
    await load();
  }

  async function patchRecruitFlags(id: string, replied: boolean) {
    await fetch("/api/owner/pipelines", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "recruit",
        id,
        replied,
        note: replied ? "Marked replied" : "Cleared replied",
      }),
    });
    await load();
  }

  async function refreshDraft(id: string) {
    await fetch("/api/owner/pipelines", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "recruit", id, action: "refresh_draft" }),
    });
    await load();
  }

  async function create(kind: "content" | "recruit") {
    await fetch("/api/owner/pipelines", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        kind === "content"
          ? { kind, title, barberId: barberId || null }
          : {
              kind,
              name,
              priceBand,
              workSetting,
              publicHandle: publicHandle || null,
            },
      ),
    });
    setTitle("");
    setBarberId("");
    setName("");
    setPublicHandle("");
    await load();
  }

  async function importCsv() {
    setImportNote(null);
    const res = await fetch("/api/owner/pipelines", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "recruit_import", csvText }),
    });
    const json = (await res.json()) as {
      error?: string;
      accepted?: number;
      duplicates?: number;
      errors?: string[];
      note?: string;
    };
    if (!res.ok) {
      setImportNote(json.error ?? "Import failed");
      return;
    }
    setImportNote(
      `Imported ${json.accepted ?? 0} · skipped ${json.duplicates ?? 0} dupes` +
        (json.errors?.length ? ` · ${json.errors.length} row errors` : ""),
    );
    setCsvText("");
    await load();
  }

  if (error) return <p className="text-[17px] underline">{error}</p>;
  if (!data) return <p className="text-[17px] text-[var(--owner-muted)]">Loading pipelines…</p>;

  const prospects = [...data.recruits].sort((a, b) => {
    const rank = (r: RecruitLead) =>
      r.stage === "lead" ? 0 : r.stage === "contacted" ? 1 : r.stage === "interview" ? 2 : 3;
    return rank(a) - rank(b);
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Pipelines</h1>
        <p className="mt-2 text-[17px] text-[var(--owner-muted)]">
          Reels + recruiting
          {data.isDemo ? " · DEMO" : ""}
        </p>
      </div>

      <div className="flex rounded-2xl bg-white p-1">
        {(["recruit", "content"] as const).map((id) => (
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
            {id === "content" ? "Reels" : "Recruitment"}
          </button>
        ))}
      </div>

      {tab === "content" ? (
        <section className="space-y-3">
          <p className="text-[15px] text-[var(--owner-muted)]">
            Everyone&apos;s reels — views and comments are manual counts. Never invented.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Reel title"
              className="h-12 flex-1 rounded-2xl bg-white px-3 text-[17px]"
            />
            <select
              value={barberId}
              onChange={(e) => setBarberId(e.target.value)}
              className="h-12 rounded-2xl bg-white px-3 text-[17px] sm:w-40"
            >
              <option value="">Barber</option>
              {(data.roster ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.shortName}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void create("content")}
              className="flex h-12 items-center justify-center rounded-2xl bg-[var(--owner-accent)] px-4 text-[17px] font-semibold text-white"
            >
              Add
            </button>
          </div>
          {data.content.length === 0 ? (
            <p className="rounded-3xl bg-white px-4 py-5 text-[17px] text-[var(--owner-muted)]">
              No reels yet.
            </p>
          ) : (
            data.content.map((c) => (
              <article key={c.id} className="rounded-[28px] bg-white p-4">
                <p className="text-lg font-semibold">{c.title}</p>
                <p className="mt-1 text-[15px] text-[var(--owner-muted)]">
                  {c.barberId ? rosterMap.get(c.barberId) ?? c.barberId : "Shop"} ·{" "}
                  {CONTENT_STAGES.find((s) => s.value === c.stage)?.label ?? c.stage}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[var(--owner-soft)] px-3 py-3">
                    <p className="text-[13px] text-[var(--owner-muted)]">Views</p>
                    <p className="text-2xl font-bold text-[var(--owner-accent)]">{fmt(c.views)}</p>
                  </div>
                  <div className="rounded-2xl bg-[var(--owner-soft)] px-3 py-3">
                    <p className="text-[13px] text-[var(--owner-muted)]">Comments</p>
                    <p className="text-2xl font-bold text-[var(--owner-accent)]">
                      {fmt(c.comments)}
                    </p>
                  </div>
                </div>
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
        <section className="space-y-4">
          <div className="rounded-[28px] bg-[var(--owner-accent)] p-5 text-white">
            <p className="text-[15px] text-white/80">Recruitment does the hunting</p>
            <p className="mt-2 text-[17px] leading-snug text-white/95">
              1) Copy the research prompt into Cursor or ChatGPT. 2) Paste the CSV here. 3) Copy each
              draft and send it yourself. Auto-text stays off until Twilio KYC + your approval —
              wasting hours searching is the part we kill first.
            </p>
            <p className="mt-3 text-[13px] text-white/75">
              {data.autoSendBlocker ?? "No auto-send in this build."}
            </p>
            <div className="mt-4 grid grid-cols-4 gap-2 text-center">
              <div>
                <p className="text-2xl font-bold">{funnel.total}</p>
                <p className="text-[12px] text-white/80">Prospects</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{funnel.withDraft}</p>
                <p className="text-[12px] text-white/80">Drafts</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{funnel.replied}</p>
                <p className="text-[12px] text-white/80">Answered</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{funnel.closed}</p>
                <p className="text-[12px] text-white/80">Closed</p>
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-[28px] bg-white p-4">
            <p className="text-[17px] font-semibold">Step 1 — Research prompt</p>
            <p className="text-[15px] text-[var(--owner-muted)]">
              Paste into a new Cursor agent or ChatGPT. It returns a CSV of garage / $40–$50 Booksy
              targets (and shop barbers). No fake phone numbers.
            </p>
            <button
              type="button"
              onClick={() =>
                void copyText("prompt", data.researchPrompt ?? "Prompt unavailable — reload")
              }
              className="flex h-14 w-full items-center justify-center rounded-2xl bg-[var(--owner-accent)] text-[17px] font-semibold text-white"
            >
              {copied === "prompt" ? "Copied" : "Copy ChatGPT / Cursor prompt"}
            </button>
            <details className="rounded-2xl bg-[var(--owner-input)] px-3 py-2 text-[13px] text-[var(--owner-muted-2)]">
              <summary className="cursor-pointer text-[15px] font-semibold">Preview prompt</summary>
              <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap font-sans">
                {data.researchPrompt}
              </pre>
            </details>
          </div>

          <div className="space-y-3 rounded-[28px] bg-white p-4">
            <p className="text-[17px] font-semibold">Step 2 — Paste research CSV</p>
            <textarea
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              rows={6}
              placeholder={"name,price_band,work_setting,public_handle,area,notes,source_url\n..."}
              className="w-full rounded-2xl bg-[var(--owner-input)] px-3 py-3 text-[15px]"
            />
            <button
              type="button"
              disabled={!csvText.trim()}
              onClick={() => void importCsv()}
              className="flex h-14 w-full items-center justify-center rounded-2xl bg-[var(--owner-accent)] text-[17px] font-semibold text-white disabled:opacity-40"
            >
              Import prospects + generate drafts
            </button>
            {importNote ? (
              <p className="text-[15px] text-[var(--owner-accent)]">{importNote}</p>
            ) : null}
          </div>

          <div className="space-y-2 rounded-[28px] bg-white p-4">
            <p className="text-[15px] font-semibold text-[var(--owner-muted-2)]">
              Or add one by hand
            </p>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name / Booksy display"
              className="h-12 w-full rounded-2xl bg-[var(--owner-input)] px-3 text-[17px]"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={priceBand}
                onChange={(e) => setPriceBand(e.target.value)}
                className="h-12 rounded-2xl bg-[var(--owner-input)] px-3 text-[17px]"
              >
                {["$40", "$45", "$50", "$55+", "unknown"].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <select
                value={workSetting}
                onChange={(e) => setWorkSetting(e.target.value as RecruitWorkSetting)}
                className="h-12 rounded-2xl bg-[var(--owner-input)] px-3 text-[17px]"
              >
                <option value="garage">Garage</option>
                <option value="mobile">Mobile</option>
                <option value="shop">Shop</option>
                <option value="unknown">Unknown</option>
              </select>
            </div>
            <input
              value={publicHandle}
              onChange={(e) => setPublicHandle(e.target.value)}
              placeholder="Public handle / area (optional)"
              className="h-12 w-full rounded-2xl bg-[var(--owner-input)] px-3 text-[17px]"
            />
            <button
              type="button"
              onClick={() => void create("recruit")}
              className="flex h-12 w-full items-center justify-center rounded-2xl bg-[var(--owner-soft)] text-[17px] font-semibold text-[var(--owner-accent)]"
            >
              Add to prospect list
            </button>
          </div>

          <p className="text-[15px] text-[var(--owner-muted)]">
            Step 3 — Copy draft → send in IG/Booksy/SMS yourself → mark Contacted / Answered.
          </p>

          {prospects.length === 0 ? (
            <p className="rounded-3xl bg-white px-4 py-5 text-[17px] text-[var(--owner-muted)]">
              No prospects yet — run the research prompt and import the CSV.
            </p>
          ) : (
            prospects.map((r) => (
              <article key={r.id} className="rounded-[28px] bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-lg font-semibold">{r.name}</p>
                    <p className="mt-1 text-[15px] text-[var(--owner-muted)]">
                      {[r.workSetting, r.priceBand, r.publicHandle].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-[13px] font-semibold ${
                      r.replied
                        ? "bg-[var(--owner-soft)] text-[var(--owner-accent)]"
                        : "bg-[var(--owner-input)] text-[var(--owner-muted)]"
                    }`}
                  >
                    {r.replied ? "Answered" : "No reply"}
                  </span>
                </div>
                {r.notes ? (
                  <p className="mt-2 text-[15px] text-[var(--owner-muted-2)]">{r.notes}</p>
                ) : null}
                {r.draftOutreach ? (
                  <div className="mt-3 rounded-2xl bg-[var(--owner-soft)] px-3 py-3">
                    <p className="text-[13px] font-semibold text-[var(--owner-accent)]">
                      Draft (not sent)
                    </p>
                    <p className="mt-1 text-[15px] text-[var(--owner-muted-2)]">{r.draftOutreach}</p>
                    <button
                      type="button"
                      onClick={() => void copyText(r.id, r.draftOutreach!)}
                      className="mt-2 flex h-12 w-full items-center justify-center rounded-2xl bg-[var(--owner-accent)] text-[15px] font-semibold text-white"
                    >
                      {copied === r.id ? "Copied — paste & send" : "Copy draft to send"}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => void refreshDraft(r.id)}
                    className="mt-3 flex h-12 w-full items-center justify-center rounded-2xl bg-[var(--owner-soft)] text-[15px] font-semibold text-[var(--owner-accent)]"
                  >
                    Generate draft
                  </button>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void patchRecruitFlags(r.id, !r.replied)}
                    className="flex h-12 items-center rounded-2xl bg-[var(--owner-input)] px-4 text-[15px] font-semibold text-[var(--owner-muted-2)]"
                  >
                    {r.replied ? "Clear answered" : "Mark answered"}
                  </button>
                  {!r.draftOutreach ? null : (
                    <button
                      type="button"
                      onClick={() => void refreshDraft(r.id)}
                      className="flex h-12 items-center rounded-2xl bg-[var(--owner-input)] px-4 text-[15px] font-semibold text-[var(--owner-muted-2)]"
                    >
                      Refresh draft
                    </button>
                  )}
                </div>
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
