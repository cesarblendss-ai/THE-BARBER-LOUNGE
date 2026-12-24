"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import type { OwnerId } from "@/lib/owner-os/types";

const PRIMARY = [
  { href: "/owner", label: "Today", icon: "⌂" },
  { href: "/owner/performance", label: "Performance", icon: "◎" },
  { href: "/owner/assistant", label: "AI", icon: "✦" },
  { href: "/owner/pipelines", label: "Pipelines", icon: "☰" },
] as const;

const MORE = [
  { href: "/owner/inbox", label: "Inbox" },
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
  const router = useRouter();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = MORE.some((item) => isActive(pathname, item.href));
  const ownerLabel = owner === "cesar" ? "Cesar" : "Alexis";

  async function logout() {
    await fetch("/api/owner/auth", { method: "DELETE" });
    router.push("/owner/login");
    router.refresh();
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
            Signed in as {ownerLabel}
            {isDemo ? " · DEMO" : ""}
          </p>
          <nav className="mt-8 space-y-1">
            {[...PRIMARY, ...MORE].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`block rounded-2xl px-3 py-3 text-[17px] ${
                  isActive(pathname, item.href)
                    ? "bg-white font-semibold text-[var(--owner-accent)]"
                    : "text-[#3d3950]"
                }`}
              >
                {item.label}
              </Link>
            ))}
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
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[var(--owner-accent)]"
              aria-expanded={moreOpen}
              aria-label="More"
            >
              ⋯
            </button>
          </header>

          {moreOpen ? (
            <div className="mx-5 mb-3 rounded-3xl bg-white p-3 md:hidden">
              {MORE.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className="block rounded-2xl px-3 py-3 text-[17px]"
                >
                  {item.label}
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

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--owner-border)] bg-white/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {PRIMARY.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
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
            className={`flex min-h-14 flex-col items-center justify-center gap-1 text-xs ${
              moreActive || moreOpen
                ? "font-semibold text-[var(--owner-accent)]"
                : "text-[#8a849c]"
            }`}
          >
            <span className="text-lg leading-none" aria-hidden>
              ···
            </span>
            More
          </button>
        </div>
      </nav>
    </div>
  );
}
