"use client";

import { useState } from "react";

import type { OwnerTask, TaskStatus } from "@/lib/owner-os/types";

type Props = {
  task: OwnerTask;
  onUpdated: () => void;
};

const STATUS_LABEL: Record<TaskStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  blocked: "Blocked",
  done: "Done",
};

export function TaskCard({ task, onUpdated }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showBlock, setShowBlock] = useState(false);
  const [blockedReason, setBlockedReason] = useState("");
  const [blockedNextAction, setBlockedNextAction] = useState("");
  const [evidence, setEvidence] = useState(task.evidenceNotes ?? "");
  const [expanded, setExpanded] = useState(false);

  async function patch(status: TaskStatus, extra: Record<string, string> = {}) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/owner/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId: task.id,
          status,
          evidenceNotes: evidence || undefined,
          ...extra,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Update failed");
      setShowBlock(false);
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  const due = task.dueAt
    ? new Date(task.dueAt).toLocaleString("en-US", {
        timeZone: "America/Los_Angeles",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "No due time";

  return (
    <article className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40">
            {task.assignee} · {task.category} · {task.recurrence}
          </p>
          <h3 className="mt-1 font-medium leading-snug text-white">{task.title}</h3>
          <p className="mt-1 text-xs text-white/45">
            Due {due} · {STATUS_LABEL[task.status]}
            {task.verifiedBy ? ` · verified ${task.verifiedBy}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="shrink-0 text-[11px] uppercase tracking-wider text-[#C9A86C]/80"
        >
          {expanded ? "Less" : "More"}
        </button>
      </div>

      {task.status === "blocked" && task.blockedReason ? (
        <p className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
          Blocked: {task.blockedReason} → next: {task.blockedNextAction}
        </p>
      ) : null}

      {task.status !== "done" ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {task.status === "open" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void patch("in_progress")}
              className="rounded-md border border-white/15 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/80 disabled:opacity-40"
            >
              Start
            </button>
          ) : null}
          <button
            type="button"
            disabled={busy}
            onClick={() => void patch("done")}
            className="rounded-md bg-[#C9A86C] px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#1a140c] disabled:opacity-40"
          >
            Done
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setShowBlock((v) => !v)}
            className="rounded-md border border-amber-500/40 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-200 disabled:opacity-40"
          >
            Block
          </button>
        </div>
      ) : null}

      {showBlock ? (
        <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
          <input
            value={blockedReason}
            onChange={(e) => setBlockedReason(e.target.value)}
            placeholder="Blocked reason (required)"
            className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
          />
          <input
            value={blockedNextAction}
            onChange={(e) => setBlockedNextAction(e.target.value)}
            placeholder="Next action (required)"
            className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void patch("blocked", { blockedReason, blockedNextAction })
            }
            className="rounded-md bg-amber-500/90 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-black"
          >
            Save blocked
          </button>
        </div>
      ) : null}

      {expanded ? (
        <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
          <label className="block text-xs text-white/50">
            Evidence / notes
            <textarea
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              rows={2}
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
            />
          </label>
          {task.status !== "done" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void patch(task.status)}
              className="text-[11px] uppercase tracking-wider text-[#E8D5A3]"
            >
              Save notes
            </button>
          ) : null}
          <ul className="space-y-1 text-[11px] text-white/40">
            {task.history
              .slice()
              .reverse()
              .slice(0, 6)
              .map((h) => (
                <li key={h.id}>
                  {new Date(h.at).toLocaleString("en-US", { timeZone: "America/Los_Angeles" })} ·{" "}
                  {h.by} · {h.type}
                  {h.note ? ` — ${h.note}` : ""}
                </li>
              ))}
          </ul>
        </div>
      ) : null}

      {error ? <p className="mt-2 text-xs text-red-300">{error}</p> : null}
    </article>
  );
}
