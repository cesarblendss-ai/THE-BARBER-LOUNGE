"use client";

import { FormEvent, useEffect, useState } from "react";

type OwnerId = "cesar" | "alexis";

export default function OwnerLoginPage() {
  const [pending, setPending] = useState(false);
  const [owner, setOwner] = useState<OwnerId>("alexis");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    function captureLink() {
      const fragment = new URLSearchParams(window.location.hash.slice(1));
      const linkToken = fragment.get("token");
      if (linkToken) {
        setToken(linkToken);
        setError(null);
        setMessage(null);
        window.history.replaceState(null, "", window.location.pathname);
      }
      return linkToken;
    }
    const linkToken = captureLink();
    window.addEventListener("hashchange", captureLink);
    void fetch("/api/owner/auth", { cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((data) => {
        if (data.owner && !linkToken) { window.location.replace("/owner"); return; }
        setDemoMode(Boolean(data.demoMode));
        setReady(Boolean(data.realAuthReady));
      })
      .catch(() => setError("Sign-in is temporarily unavailable. Reload to retry."))
      .finally(() => setLoading(false));
    return () => window.removeEventListener("hashchange", captureLink);
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/owner/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(demoMode ? { owner } : token ? { action: "redeem", token } : { action: "request", email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Sign-in failed. Please retry.");
        if (token && res.status === 401) setToken(null);
      } else if (demoMode || token) {
        window.location.replace("/owner");
      } else {
        setMessage(data.message);
      }
    } catch {
      setError("Connection interrupted. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="owner-os-root relative flex min-h-screen items-center justify-center px-4 py-8">
      <form onSubmit={onSubmit} className="relative w-full max-w-[420px] space-y-5 rounded-[28px] bg-white p-6">
        <div>
          <p className="text-[17px] text-[var(--owner-accent)]">The Barber Lounge</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-[var(--owner-text)]">{token ? "Confirm sign-in" : "Sign in"}</h1>
          <p className="mt-2 text-[17px] leading-relaxed text-[var(--owner-muted)]">
            {token ? "Confirm to open your private owner workspace." : "Enter your authorized email to receive a secure, single-use sign-in link."}
          </p>
        </div>
        {demoMode ? (
          <div className="space-y-2">
            <p className="rounded-2xl bg-[var(--owner-soft)] px-4 py-3 text-[15px] text-[var(--owner-accent)]">Local demo — sample data only.</p>
            <label htmlFor="owner-role" className="text-[17px]">Who is signing in</label>
            <select id="owner-role" value={owner} onChange={(e) => setOwner(e.target.value as OwnerId)}
              className="h-12 w-full rounded-2xl border border-[var(--owner-border)] bg-[var(--owner-input)] px-3 text-[17px]">
              <option value="alexis">Alexis — ops / floor / retention</option>
              <option value="cesar">Cesar — growth / content / recruiting</option>
            </select>
          </div>
        ) : !token ? (
          <div className="space-y-2">
            <label htmlFor="owner-email" className="text-[17px]">Email address</label>
            <input id="owner-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
              value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254}
              disabled={loading || !ready || pending}
              className="h-12 w-full rounded-2xl border border-[var(--owner-border)] bg-[var(--owner-input)] px-3 text-[17px] text-[var(--owner-text)]" />
          </div>
        ) : null}
        {!loading && !ready && !demoMode && <p role="status" className="text-[15px] text-[var(--owner-muted)]">Sign-in is temporarily unavailable. Contact the workspace administrator.</p>}
        {message && <p role="status" className="text-[15px] text-[var(--owner-muted)]">{message} Check your inbox or spam folder. Links expire after 15 minutes.</p>}
        {error && <p role="alert" className="text-[15px] text-red-700">{error}</p>}
        <button type="submit" disabled={loading || pending || (!ready && !demoMode)}
          className="h-12 w-full rounded-2xl bg-[var(--owner-accent)] text-[17px] font-semibold text-white hover:bg-[var(--owner-accent-hover)] disabled:opacity-50">
          {loading ? "Checking sign-in…" : pending ? "Please wait…" : demoMode ? "Open workspace" : token ? "Confirm sign-in" : "Email me a sign-in link"}
        </button>
        {token && <button type="button" onClick={() => { setToken(null); setError(null); }} className="w-full py-2 text-[var(--owner-accent)]">Request a new link</button>}
      </form>
    </div>
  );
}
