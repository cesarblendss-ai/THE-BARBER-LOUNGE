"use client";

import { useState } from "react";

import type { OwnerTask, TaskStatus } from "@/lib/owner-os/types";

type Props = {
  task: OwnerTask;
  onUpdated: () => void;
};

function statusLabel(task: OwnerTask, overdue: boolean): string {
  if (task.status === "done") return "Done";
  if (task.status === "blocked") return "Blocked";
  if (overdue) return "Overdue";
  if (task.status === "in_progress") return "Open";
  return "Open";
}

export function TaskCard({ task, onUpdated }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showBlock, setShowBlock] = useState(false);
  const [blockedReason, setBlockedReason] = useState("");
  const [blockedNextAction, setBlockedNextAction] = useState("");
  const [evidence, setEvidence] = useState(task.evidenceNotes ?? "");
  const [expanded, setExpanded] = useState(false);

  const overdue =
    task.status !== "done" &&
    Boolean(task.dueAt) &&
    new Date(task.dueAt!).getTime() < Date.now();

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
    : "No due date";

  const side = statusLabel(task, overdue);

  return (
    <article className="rounded-3xl bg-white px-4 py-4">
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--owner-soft)] text-xs font-bold text-[var(--owner-accent)]">
          {side.slice(0, 4)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold text-[var(--owner-text)]">{task.title}</p>
          <p className="mt-1 text-[17px] text-[var(--owner-muted)]">
            {task.assignee} · due {due}
            {task.verifiedBy ? ` · verified ${task.verifiedBy}` : ""}
          </p>
          {task.status === "blocked" && task.blockedReason ? (
            <p className="mt-2 text-[15px] text-[var(--owner-muted-2)]">
              Blocked: {task.blockedReason} → {task.blockedNextAction}
            </p>
          ) : null}
          {task.status === "done" && task.completedAt ? (
            <p className="mt-2 text-[15px] text-[var(--owner-muted)]">
              Done{" "}
              {new Date(task.completedAt).toLocaleString("en-US", {
                timeZone: "America/Los_Angeles",
              })}
              {task.evidenceNotes ? ` · ${task.evidenceNotes}` : ""}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="text-[15px] font-medium text-[var(--owner-accent)]"
        >
          {expanded ? "Less" : "More"}
        </button>
      </div>

      {task.status !== "done" ? (
        <div className="mt-3 space-y-2">
          <input
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
            placeholder={
              task.evidenceRequired?.trim()
                ? `Evidence required: ${task.evidenceRequired}`
                : "Evidence notes required to mark Done"
            }
            className="h-12 w-full rounded-2xl bg-[var(--owner-input)] px-3 text-[17px]"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !evidence.trim()}
              onClick={() => void patch("done")}
              className="flex h-12 min-w-[7rem] items-center justify-center rounded-2xl bg-[var(--owner-accent)] px-4 text-[17px] font-semibold text-white hover:bg-[var(--owner-accent-hover)] disabled:opacity-40"
            >
              Done
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowBlock((v) => !v)}
              className="flex h-12 items-center justify-center rounded-2xl bg-[var(--owner-input)] px-4 text-[17px] font-semibold text-[var(--owner-text)]"
            >
              Block
            </button>
          </div>
        </div>
      ) : null}

      {showBlock ? (
        <div className="mt-3 space-y-2 border-t border-[var(--owner-border)] pt-3">
          <input
            value={blockedReason}
            onChange={(e) => setBlockedReason(e.target.value)}
            placeholder="Blocked reason (required)"
            className="h-12 w-full rounded-2xl bg-[var(--owner-input)] px-3 text-[17px]"
          />
          <input
            value={blockedNextAction}
            onChange={(e) => setBlockedNextAction(e.target.value)}
            placeholder="Next action (required)"
            className="h-12 w-full rounded-2xl bg-[var(--owner-input)] px-3 text-[17px]"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void patch("blocked", { blockedReason, blockedNextAction })}
            className="flex h-12 w-full items-center justify-center rounded-2xl bg-[var(--owner-accent)] text-[17px] font-semibold text-white"
          >
            Save blocked
          </button>
        </div>
      ) : null}

      {expanded ? (
        <div className="mt-3 space-y-2 border-t border-[var(--owner-border)] pt-3">
          <label className="block text-[15px] text-[var(--owner-muted)]">
            Evidence / notes
            <textarea
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              rows={2}
              className="mt-1 w-full rounded-2xl bg-[var(--owner-input)] px-3 py-2 text-[17px]"
            />
          </label>
          {task.status !== "done" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void patch(task.status)}
              className="text-[15px] font-medium text-[var(--owner-accent)]"
            >
              Save notes
            </button>
          ) : null}
          <ul className="space-y-1 text-[13px] text-[var(--owner-muted)]">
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

      {error ? <p className="mt-2 text-[15px] text-red-700 underline">{error}</p> : null}
    </article>
  );
}
