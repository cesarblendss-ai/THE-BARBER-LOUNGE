import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { BarberProfile } from "@/components/owner/BarberProfile";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { getOwnerFromCookies, isOwnerOsDemoMode } from "@/lib/owner-os/auth";

export default async function BarberPerformancePage({
  params,
}: {
  params: Promise<{ barberId: string }>;
}) {
  const owner = await getOwnerFromCookies(await cookies());
  if (!owner) redirect("/owner/login");
  const { barberId } = await params;
  return (
    <OwnerShell owner={owner} isDemo={isOwnerOsDemoMode()}>
      <BarberProfile barberId={barberId} />
    </OwnerShell>
  );
}
