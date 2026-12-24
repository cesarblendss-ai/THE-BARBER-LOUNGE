"use client";

import { FormEvent, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type OwnerId = "cesar" | "alexis";

export default function OwnerLoginPage() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [owner, setOwner] = useState<OwnerId>("alexis");
  const [error, setError] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState<boolean | null>(null);
  const [blocker, setBlocker] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/owner/auth")
      .then((r) => r.json())
      .then(
        (data: {
          owner?: OwnerId | null;
          demoMode?: boolean;
          authBlocker?: string | null;
        }) => {
          if (data.owner) router.replace("/owner");
          setDemoMode(Boolean(data.demoMode));
          setBlocker(data.authBlocker ?? null);
        },
      )
      .catch(() => setDemoMode(false));
  }, [router]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await fetch("/api/owner/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ owner }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Sign-in failed");
        return;
      }
      router.replace("/owner");
      router.refresh();
    });
  }

  return (
    <div className="owner-os-root relative flex min-h-screen items-center justify-center px-4">
      <form
        onSubmit={onSubmit}
        className="relative w-full max-w-[420px] space-y-5 rounded-[28px] bg-white p-6"
      >
        <div>
          <p className="text-[17px] text-[var(--owner-accent)]">The Barber Lounge</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-[var(--owner-text)]">
            Sign in
          </h1>
          <p className="mt-2 text-[17px] leading-relaxed text-[var(--owner-muted)]">
            For Cesar and Alexis. This screen is private.
          </p>
        </div>

        {demoMode ? (
          <div className="rounded-2xl bg-[var(--owner-soft)] px-4 py-3 text-[15px] text-[var(--owner-accent)]">
            DEMO — pick a role and open the workspace. No password. Sample data only.
          </div>
        ) : null}

        {blocker && !demoMode ? (
          <div className="rounded-2xl border border-[var(--owner-border)] bg-[var(--owner-input)] px-4 py-3 text-[15px] text-[var(--owner-muted-2)]">
            {blocker}
          </div>
        ) : null}

        <div className="space-y-2">
          <label htmlFor="owner-role" className="text-[17px] text-[#3d3950]">
            Who is signing in
          </label>
          <select
            id="owner-role"
            value={owner}
            onChange={(e) => setOwner(e.target.value as OwnerId)}
            className="h-12 w-full rounded-2xl border border-[var(--owner-border)] bg-[var(--owner-input)] px-3 text-[17px] text-[var(--owner-text)] outline-none"
            disabled={!demoMode}
          >
            <option value="alexis">Alexis — ops / floor / retention</option>
            <option value="cesar">Cesar — growth / content / recruiting</option>
          </select>
        </div>

        {error ? (
          <p className="text-[17px] text-[var(--owner-text)] underline">{error}</p>
        ) : null}

        <button
          type="submit"
          disabled={pending || !demoMode}
          className="h-12 w-full rounded-2xl bg-[var(--owner-accent)] text-[17px] font-semibold text-white hover:bg-[var(--owner-accent-hover)] disabled:opacity-50"
        >
          {pending ? "Opening…" : "Open workspace"}
        </button>

        {!demoMode ? (
          <p className="text-[15px] text-[var(--owner-muted)]">
            Set <code className="text-[var(--owner-accent)]">OWNER_OS_USE_DEMO=1</code> in local{" "}
            <code>.env.local</code> for Monday rehearsal. Do not deploy until magic-link auth is
            connected.
          </p>
        ) : null}
      </form>
    </div>
  );
}
