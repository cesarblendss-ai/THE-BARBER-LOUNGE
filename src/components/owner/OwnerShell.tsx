"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import type { OwnerId } from "@/lib/owner-os/types";

const PRIMARY = [
  { href: "/owner", label: "Today", icon: "⌂" },
  { href: "/owner/performance", label: "Performance", icon: "◎" },
  { href: "/owner/assistant", label: "AI", icon: "✦" },
  { href: "/owner/pipelines", label: "Pipelines", icon: "☰" },
] as const;

const MORE = [
  { href: "/owner/inbox", label: "Inbox" },
  { href: "/owner/knowledge", label: "Knowledge" },
  { href: "/owner/import", label: "Import" },
  { href: "/owner/settings", label: "Settings" },
] as const;

function isActive(pathname: string, href: string) {
  return href === "/owner" ? pathname === "/owner" : pathname.startsWith(href);
}

export function OwnerShell({
  owner,
  isDemo,
  children,
}: {
  owner: OwnerId;
  isDemo: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [inboxCount, setInboxCount] = useState(0);
  const moreActive = MORE.some((item) => isActive(pathname, item.href));
  const ownerLabel = owner === "cesar" ? "Cesar" : "Alexis";
  const roleHint = owner === "cesar" ? "Growth · recruiting · systems" : "Floor · coaching · ops";

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/owner/inbox")
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as {
          proposals?: unknown[];
          notifications?: Array<{ readAt?: string | null }>;
        };
        const unread =
          (data.proposals?.length ?? 0) +
          (data.notifications?.filter((n) => !n.readAt).length ?? 0);
        if (!cancelled) setInboxCount(unread);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  async function logout() {
    try {
      const response = await fetch("/api/owner/auth", { method: "DELETE" });
      if (!response.ok) throw new Error();
      window.location.replace("/owner/login");
    } catch {
      window.alert("Sign-out could not be completed. Please try again.");
    }
  }

  return (
    <div className="owner-os-root min-h-screen">
      {isDemo ? (
        <div className="bg-[var(--owner-accent)] px-4 py-2 text-center text-[13px] font-semibold text-white">
          DEMO — synthetic / sample data · not production
        </div>
      ) : null}
      <div className="mx-auto flex min-h-screen max-w-6xl">
        <aside className="hidden w-60 shrink-0 px-4 py-8 md:block">
          <p className="text-[15px] text-[var(--owner-accent)]">The Barber Lounge</p>
          <p className="mt-1 text-2xl font-bold tracking-tight">Owner OS</p>
          <p className="mt-1 text-[15px] text-[var(--owner-muted)]">
            {ownerLabel}
            {isDemo ? " · DEMO" : ""}
          </p>
          <p className="mt-0.5 text-[13px] text-[var(--owner-muted)]">{roleHint}</p>
          <nav className="mt-8 space-y-1" aria-label="Owner OS">
            {[...PRIMARY, ...MORE].map((item) => {
              const active = isActive(pathname, item.href);
              const showBadge = item.href === "/owner/inbox" && inboxCount > 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center justify-between rounded-2xl px-3 py-3 text-[17px] ${
                    active
                      ? "bg-white font-semibold text-[var(--owner-accent)]"
                      : "text-[#3d3950]"
                  }`}
                >
                  <span>{item.label}</span>
                  {showBadge ? (
                    <span className="rounded-full bg-[var(--owner-accent)] px-2 py-0.5 text-[12px] font-semibold text-white">
                      {inboxCount > 9 ? "9+" : inboxCount}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-6 px-3 text-[17px] text-[var(--owner-muted)]"
          >
            Sign out
          </button>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between px-5 pb-2 pt-5 md:hidden">
            <div>
              <p className="text-[15px] text-[var(--owner-accent)]">The Barber Lounge</p>
              <p className="text-[17px] text-[var(--owner-muted)]">
                {ownerLabel}
                {isDemo ? " · DEMO" : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMoreOpen((o) => !o)}
              className="relative flex h-12 w-12 items-center justify-center rounded-full bg-white text-[var(--owner-accent)]"
              aria-expanded={moreOpen}
              aria-label="More"
            >
              ⋯
              {inboxCount > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-[var(--owner-accent)]" />
              ) : null}
            </button>
          </header>

          {moreOpen ? (
            <div className="mx-5 mb-3 rounded-3xl bg-white p-3 md:hidden">
              {MORE.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className="flex items-center justify-between rounded-2xl px-3 py-3 text-[17px]"
                >
                  <span>{item.label}</span>
                  {item.href === "/owner/inbox" && inboxCount > 0 ? (
                    <span className="rounded-full bg-[var(--owner-accent)] px-2 py-0.5 text-[12px] font-semibold text-white">
                      {inboxCount}
                    </span>
                  ) : null}
                </Link>
              ))}
              <button
                type="button"
                onClick={() => void logout()}
                className="block w-full rounded-2xl px-3 py-3 text-left text-[17px] text-[var(--owner-muted)]"
              >
                Sign out
              </button>
            </div>
          ) : null}

          <main className="flex-1 px-5 pb-28 pt-2 md:px-8 md:pb-10 md:pt-8">{children}</main>
        </div>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--owner-border)] bg-white/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur md:hidden"
        aria-label="Primary"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {PRIMARY.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 text-xs ${
                  active ? "font-semibold text-[var(--owner-accent)]" : "text-[#8a849c]"
                }`}
              >
                <span className="text-lg leading-none" aria-hidden>
                  {item.icon}
                </span>
                {item.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((o) => !o)}
            className={`relative flex min-h-14 flex-col items-center justify-center gap-1 text-xs ${
              moreActive || moreOpen
                ? "font-semibold text-[var(--owner-accent)]"
                : "text-[#8a849c]"
            }`}
          >
            <span className="text-lg leading-none" aria-hidden>
              ···
            </span>
            More
            {inboxCount > 0 ? (
              <span className="absolute right-3 top-1 h-2 w-2 rounded-full bg-[var(--owner-accent)]" />
            ) : null}
          </button>
        </div>
      </nav>
    </div>
  );
}
