import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AssistantPanel } from "@/components/owner/AssistantPanel";
import { getOwnerFromCookies } from "@/lib/owner-os/auth";

export default async function OwnerAssistantPage() {
  const owner = await getOwnerFromCookies(await cookies());
  if (!owner) redirect("/owner/login");
  return (
    <Suspense fallback={<p className="text-[17px] text-[var(--owner-muted)]">Loading AI…</p>}>
      <AssistantPanel />
    </Suspense>
  );
}
