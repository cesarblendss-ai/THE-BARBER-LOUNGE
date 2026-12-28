import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { KnowledgePanel } from "@/components/owner/KnowledgePanel";
import { getOwnerFromCookies } from "@/lib/owner-os/auth";

export default async function OwnerKnowledgePage() {
  const owner = await getOwnerFromCookies(await cookies());
  if (!owner) redirect("/owner/login");
  return <KnowledgePanel />;
}
