import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";

import { OwnerPwaRegister } from "@/components/owner/OwnerPwaRegister";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { getOwnerFromCookies, isOwnerOsDemoMode } from "@/lib/owner-os/auth";

import "./owner-os.css";

export const metadata: Metadata = {
  title: "Owner OS — The Barber Lounge",
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    title: "Owner OS",
    statusBarStyle: "default",
  },
  manifest: "/owner-manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f4f1fb",
  viewportFit: "cover",
};

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const owner = await getOwnerFromCookies(await cookies());
  const isDemo = isOwnerOsDemoMode();

  if (!owner) {
    return (
      <div className="owner-os-root">
        <OwnerPwaRegister />
        {children}
      </div>
    );
  }

  return (
    <OwnerShell owner={owner} isDemo={isDemo}>
      <OwnerPwaRegister />
      {children}
    </OwnerShell>
  );
}
