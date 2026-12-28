import { NextRequest, NextResponse } from "next/server";

import { getOwnerFromRequest, unauthorizedOwnerResponse } from "@/lib/owner-os/auth";
import { draftOwnerBrief } from "@/lib/owner-os/brief";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const owner = await getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const brief = await draftOwnerBrief(owner);
  return NextResponse.json({ brief });
}
