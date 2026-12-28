import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { PipelinesPanel } from "@/components/owner/PipelinesPanel";
import { getOwnerFromCookies } from "@/lib/owner-os/auth";

export default async function OwnerPipelinesPage() {
  const owner = await getOwnerFromCookies(await cookies());
  if (!owner) redirect("/owner/login");
  return <PipelinesPanel />;
}
