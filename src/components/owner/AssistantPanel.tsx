"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

type Msg = {
  id: string;
  role: string;
  content: string;
  simulated?: boolean;
  proposalIds?: string[];
  citations?: Array<{ label: string; id: string }>;
};

const QUICK = [
  "What should I do today?",
  "How is Sebas improving this week?",
  "Assign Alexis bathroom and fridge verification today with photo evidence.",
  "Draft a coaching plan for Sebas on rebooking.",
];

export function AssistantPanel() {
  const router = useRouter();
  const search = useSearchParams();
  const [threadId, setThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState(search.get("q") ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openaiConnected, setOpenaiConnected] = useState(false);
  const [isDemo, setIsDemo] = useState(false);

  useEffect(() => {
    void fetch("/api/owner/assistant")
      .then(async (res) => {
        if (res.status === 401) {
          router.replace("/owner/login");
          return;
        }
        const data = (await res.json()) as {
          openaiConnected?: boolean;
          isDemo?: boolean;
        };
        setOpenaiConnected(Boolean(data.openaiConnected));
        setIsDemo(Boolean(data.isDemo));
      })
      .catch(() => undefined);
  }, [router]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setBusy(true);
    setError(null);
    setMessages((m) => [
      ...m,
      { id: `local_${Date.now()}`, role: "user", content: message },
    ]);
    setInput("");
    try {
      const res = await fetch("/api/owner/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, threadId }),
      });
      const data = (await res.json()) as {
        error?: string;
        threadId?: string;
        messages?: Msg[];
        reply?: Msg;
      };
      if (!res.ok) throw new Error(data.error ?? "Assistant failed");
      if (data.threadId) setThreadId(data.threadId);
      if (data.messages) setMessages(data.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Assistant failed");
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-4xl font-bold tracking-tight">AI</h1>
        <p className="mt-2 text-[17px] text-[var(--owner-muted)]">
          Role-scoped tools · drafts need approval · never auto-sends
          {isDemo ? " · DEMO" : ""}
        </p>
      </div>

      <div
        className={`rounded-2xl px-4 py-3 text-[15px] ${
          openaiConnected
            ? "bg-[var(--owner-soft)] text-[var(--owner-accent)]"
            : "bg-white text-[var(--owner-muted-2)]"
        }`}
      >
        {openaiConnected
          ? "OpenAI connected (server-side). API billing is separate from ChatGPT."
          : "OPENAI_API_KEY not connected — simulated tool path only. Set key in server env when approved."}
      </div>

      <div className="flex flex-wrap gap-2">
        {QUICK.map((q) => (
          <button
            key={q}
            type="button"
            disabled={busy}
            onClick={() => void send(q)}
            className="rounded-2xl bg-white px-3 py-2 text-left text-[15px] text-[var(--owner-muted-2)]"
          >
            {q}
          </button>
        ))}
      </div>

      <div className="space-y-3 rounded-[28px] bg-white p-4 min-h-[280px]">
        {messages.length === 0 ? (
          <p className="text-[17px] text-[var(--owner-muted)]">
            Ask for today priorities, performance with sources, or propose a task.
          </p>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-2xl px-3 py-3 text-[17px] ${
                m.role === "user" ? "bg-[var(--owner-soft)]" : "bg-[var(--owner-input)]"
              }`}
            >
              <p className="text-[13px] font-semibold text-[var(--owner-accent)]">
                {m.role === "user" ? "You" : m.simulated ? "Assistant (simulated)" : "Assistant"}
              </p>
              <p className="mt-1 whitespace-pre-wrap">{m.content}</p>
              {m.proposalIds?.length ? (
                <Link
                  href="/owner/inbox"
                  className="mt-2 inline-flex h-12 items-center rounded-2xl bg-[var(--owner-accent)] px-4 text-[15px] font-semibold text-white"
                >
                  Review approval
                </Link>
              ) : null}
              {m.citations?.length ? (
                <p className="mt-2 text-[13px] text-[var(--owner-muted)]">
                  Sources: {m.citations.map((c) => c.label).slice(0, 4).join(" · ")}
                </p>
              ) : null}
            </div>
          ))
        )}
      </div>

      <form onSubmit={onSubmit} className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Message Owner OS…"
          className="h-14 flex-1 rounded-2xl bg-white px-4 text-[17px]"
        />
        <button
          type="submit"
          disabled={busy}
          className="flex h-14 items-center rounded-2xl bg-[var(--owner-accent)] px-5 text-[17px] font-semibold text-white disabled:opacity-50"
        >
          {busy ? "…" : "Send"}
        </button>
      </form>
      {error ? <p className="text-[17px] underline">{error}</p> : null}
    </div>
  );
}
