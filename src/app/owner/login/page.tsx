"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type OwnerId = "cesar" | "alexis";

export default function OwnerLoginPage() {
  const router = useRouter();
  const [owner, setOwner] = useState<OwnerId>("alexis");
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [keysConfigured, setKeysConfigured] = useState<{ cesar: boolean; alexis: boolean } | null>(
    null,
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void fetch("/api/owner/auth")
      .then((r) => r.json())
      .then((data: { owner?: OwnerId | null; keysConfigured?: { cesar: boolean; alexis: boolean } }) => {
        if (data.owner) router.replace("/owner");
        setKeysConfigured(data.keysConfigured ?? null);
      })
      .catch(() => setKeysConfigured(null));
  }, [router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/owner/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ owner, key }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Sign-in failed");
      router.replace("/owner");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto max-w-md">
      <h1 className="font-serif text-3xl text-white">Owner sign-in</h1>
      <p className="mt-2 text-sm text-white/55">
        Cesar and Alexis only. Keys live in <code className="text-[#E8D5A3]">.env.local</code> — never
        in the repo.
      </p>

      {keysConfigured && (!keysConfigured.cesar || !keysConfigured.alexis) ? (
        <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          Missing keys: {!keysConfigured.cesar ? "OWNER_CESAR_KEY " : ""}
          {!keysConfigured.alexis ? "OWNER_ALEXIS_KEY" : ""}. Add them locally before Monday use.
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {(["alexis", "cesar"] as const).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setOwner(id)}
              className={`rounded-lg border px-3 py-3 text-sm font-semibold uppercase tracking-wider ${
                owner === id
                  ? "border-[#C9A86C] bg-[#C9A86C]/15 text-[#E8D5A3]"
                  : "border-white/15 text-white/60"
              }`}
            >
              {id === "cesar" ? "Cesar" : "Alexis"}
            </button>
          ))}
        </div>
        {/* Hidden username for password-manager / a11y pairing */}
        <input type="text" name="username" autoComplete="username" value={owner} readOnly className="sr-only" tabIndex={-1} aria-hidden />
        <label className="block text-sm text-white/70">
          Owner key
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            className="mt-2 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-3 text-white outline-none focus:border-[#C9A86C]"
            required
          />
        </label>
        {error ? <p className="text-sm text-red-300">{error}</p> : null}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-[#C9A86C] px-4 py-3 text-sm font-semibold uppercase tracking-wider text-[#1a140c] disabled:opacity-50"
        >
          {loading ? "Checking…" : "Enter Owner OS"}
        </button>
      </form>
    </section>
  );
}
