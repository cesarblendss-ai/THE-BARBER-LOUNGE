import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { PerformanceBoard } from "@/components/owner/PerformanceBoard";
import { getOwnerFromCookies } from "@/lib/owner-os/auth";

export default async function OwnerPerformancePage() {
  const owner = await getOwnerFromCookies(await cookies());
  if (!owner) redirect("/owner/login");
  return <PerformanceBoard />;
}
