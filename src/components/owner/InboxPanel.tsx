"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Proposal = {
  id: string;
  title: string;
  summary: string;
  state: string;
  payloadVersion: number;
  kind: string;
  proposedAt: string;
};

type Notification = {
  id: string;
  kind: string;
  title: string;
  body: string;
  href?: string | null;
  readAt?: string | null;
};

export function InboxPanel() {
  const router = useRouter();
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/owner/inbox");
    if (res.status === 401) {
      router.replace("/owner/login");
      return;
    }
    const data = (await res.json()) as {
      error?: string;
      proposals: Proposal[];
      notifications: Notification[];
    };
    if (!res.ok) {
      setError(data.error ?? "Failed");
      return;
    }
    setProposals(data.proposals);
    setNotifications(data.notifications);
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function decide(p: Proposal, decision: "approved" | "rejected") {
    setBusyId(p.id);
    setError(null);
    try {
      const res = await fetch("/api/owner/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proposalId: p.id,
          decision,
          expectedVersion: p.payloadVersion,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Failed");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  async function ack(id: string, action: "ack" | "snooze" = "ack") {
    await fetch("/api/owner/inbox", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: id, action }),
    });
    await load();
  }

  const unread = notifications.filter((n) => !n.readAt);
  const read = notifications.filter((n) => n.readAt);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">Inbox</h1>
        <p className="mt-2 text-[17px] text-[var(--owner-muted)]">
          Activity queue — approvals first, then unread. Not customer DMs.
        </p>
        <p className="mt-1 text-[15px] text-[var(--owner-muted)]">
          {proposals.length} approvals · {unread.length} unread
        </p>
      </div>

      {error ? <p className="text-[17px] underline">{error}</p> : null}

      <section>
        <h2 className="mb-3 text-xl font-bold">Approvals</h2>
        <div className="space-y-3">
          {proposals.length === 0 ? (
            <p className="rounded-3xl bg-white px-4 py-5 text-[17px] text-[var(--owner-muted)]">
              No pending approvals.
            </p>
          ) : (
            proposals.map((p) => (
              <article key={p.id} className="rounded-[28px] bg-white p-5">
                <p className="text-lg font-semibold">{p.title}</p>
                <p className="mt-1 text-[17px] text-[var(--owner-muted)]">{p.summary}</p>
                <p className="mt-1 text-[13px] text-[var(--owner-muted)]">
                  {p.kind} · v{p.payloadVersion}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === p.id}
                    onClick={() => void decide(p, "approved")}
                    className="flex h-14 items-center rounded-2xl bg-[var(--owner-accent)] px-5 text-[17px] font-semibold text-white"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={busyId === p.id}
                    onClick={() => void decide(p, "rejected")}
                    className="flex h-14 items-center rounded-2xl bg-[var(--owner-input)] px-5 text-[17px] font-semibold"
                  >
                    Reject
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-bold">Activity</h2>
        <div className="space-y-3">
          {[...unread, ...read].length === 0 ? (
            <p className="rounded-3xl bg-white px-4 py-5 text-[17px] text-[var(--owner-muted)]">
              Inbox clear.
            </p>
          ) : (
            [...unread, ...read].map((n) => (
              <article
                key={n.id}
                className={`rounded-[28px] px-4 py-4 ${
                  n.readAt ? "bg-white" : "bg-[var(--owner-soft)]"
                }`}
              >
                <p className="text-[13px] font-semibold uppercase text-[var(--owner-accent)]">
                  {n.kind}
                  {!n.readAt ? " · new" : ""}
                </p>
                <p className="mt-1 text-lg font-semibold">{n.title}</p>
                <p className="mt-1 text-[17px] text-[var(--owner-muted)]">{n.body}</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {n.href ? (
                    <Link
                      href={n.href}
                      className="flex h-12 items-center rounded-2xl bg-[var(--owner-accent)] px-4 text-[15px] font-semibold text-white"
                    >
                      Open
                    </Link>
                  ) : null}
                  {!n.readAt ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void ack(n.id, "ack")}
                        className="flex h-12 items-center rounded-2xl bg-white px-4 text-[15px] font-semibold text-[var(--owner-muted-2)]"
                      >
                        Acknowledge
                      </button>
                      <button
                        type="button"
                        onClick={() => void ack(n.id, "snooze")}
                        className="flex h-12 items-center rounded-2xl bg-white px-4 text-[15px] font-semibold text-[var(--owner-muted)]"
                      >
                        Snooze 4h
                      </button>
                    </>
                  ) : null}
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
