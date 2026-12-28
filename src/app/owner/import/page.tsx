import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { ImportPanel } from "@/components/owner/ImportPanel";
import { getOwnerFromCookies } from "@/lib/owner-os/auth";

export default async function OwnerImportPage() {
  const owner = await getOwnerFromCookies(await cookies());
  if (!owner) redirect("/owner/login");
  return <ImportPanel />;
}
