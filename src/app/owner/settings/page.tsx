import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { SettingsPanel } from "@/components/owner/SettingsPanel";
import { getOwnerFromCookies } from "@/lib/owner-os/auth";

export default async function OwnerSettingsPage() {
  const owner = await getOwnerFromCookies(await cookies());
  if (!owner) redirect("/owner/login");
  return <SettingsPanel />;
}
