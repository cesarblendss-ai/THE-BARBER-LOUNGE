import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { InboxPanel } from "@/components/owner/InboxPanel";
import { getOwnerFromCookies } from "@/lib/owner-os/auth";

export default async function OwnerInboxPage() {
  const owner = await getOwnerFromCookies(await cookies());
  if (!owner) redirect("/owner/login");
  return <InboxPanel />;
}
