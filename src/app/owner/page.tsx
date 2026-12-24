import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { OwnerHome } from "@/components/owner/OwnerHome";
import { getOwnerFromCookies } from "@/lib/owner-os/auth";

export default async function OwnerPage() {
  const owner = getOwnerFromCookies(await cookies());
  if (!owner) redirect("/owner/login");
  return <OwnerHome />;
}
