import { NextRequest, NextResponse } from "next/server";

import {
  clearOwnerSessionCookie,
  getOwnerFromRequest,
  ownerKeysConfigured,
  setOwnerSessionCookie,
  unauthorizedOwnerResponse,
  verifyOwnerPassword,
} from "@/lib/owner-os/auth";
import type { OwnerId } from "@/lib/owner-os/types";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const owner = getOwnerFromRequest(request);
  const keys = ownerKeysConfigured();
  return NextResponse.json({
    owner,
    keysConfigured: keys,
    demoMode: process.env.OWNER_OS_USE_DEMO === "1" || process.env.OWNER_OS_USE_DEMO === "true",
  });
}

export async function POST(request: NextRequest) {
  let body: { owner?: string; key?: string };
  try {
    body = (await request.json()) as { owner?: string; key?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const owner = body.owner?.trim() as OwnerId | undefined;
  const key = body.key?.trim() ?? "";
  if (owner !== "cesar" && owner !== "alexis") {
    return NextResponse.json({ error: "Choose Cesar or Alexis." }, { status: 400 });
  }

  const keys = ownerKeysConfigured();
  if (!keys[owner]) {
    return NextResponse.json(
      {
        error:
          "Owner key not configured. Set OWNER_CESAR_KEY / OWNER_ALEXIS_KEY in .env.local (never commit values).",
      },
      { status: 503 },
    );
  }

  if (!verifyOwnerPassword(owner, key)) {
    return NextResponse.json({ error: "Invalid owner key." }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true, owner });
  setOwnerSessionCookie(response, owner);
  return response;
}

export async function DELETE(request: NextRequest) {
  if (!getOwnerFromRequest(request)) return unauthorizedOwnerResponse();
  const response = NextResponse.json({ ok: true });
  clearOwnerSessionCookie(response);
  return response;
}
