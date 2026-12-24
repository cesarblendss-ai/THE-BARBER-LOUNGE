import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";

import { getOwnerFromCookies } from "@/lib/owner-os/auth";

export const metadata: Metadata = {
  title: "Owner OS — The Barber Lounge",
  robots: { index: false, follow: false },
};

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const owner = getOwnerFromCookies(await cookies());

  return (
    <div className="min-h-screen bg-[#0c0c0c] text-white">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/90 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C9A86C]/80">
              Private · Owner OS
            </p>
            <p className="font-serif text-lg text-white">
              {owner ? (owner === "cesar" ? "Cesar" : "Alexis") : "Sign in"}
            </p>
          </div>
          {owner ? (
            <nav className="flex flex-wrap justify-end gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/70">
              <Link href="/owner" className="hover:text-[#E8D5A3]">
                Today
              </Link>
              <Link href="/owner/performance" className="hover:text-[#E8D5A3]">
                Scorecard
              </Link>
              <Link href="/owner/import" className="hover:text-[#E8D5A3]">
                Import
              </Link>
              <Link href="/owner/pipelines" className="hover:text-[#E8D5A3]">
                Pipelines
              </Link>
            </nav>
          ) : null}
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-6">{children}</main>
      <p className="px-4 pb-8 text-center text-[11px] text-white/35">
        Not public · No client PII · No automatic money moves
      </p>
    </div>
  );
}
