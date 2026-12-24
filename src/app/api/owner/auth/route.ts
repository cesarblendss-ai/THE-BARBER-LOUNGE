import { NextRequest, NextResponse } from "next/server";

import {
  AUTH_BLOCKER_MESSAGE,
  clearOwnerSessionCookie,
  getOwnerFromRequest,
  isOwnerOsDemoMode,
  realOwnerAuthReady,
  setOwnerSessionCookie,
  unauthorizedOwnerResponse,
} from "@/lib/owner-os/auth";
import type { OwnerId } from "@/lib/owner-os/types";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const owner = getOwnerFromRequest(request);
  return NextResponse.json({
    owner,
    demoMode: isOwnerOsDemoMode(),
    realAuthReady: realOwnerAuthReady(),
    authBlocker: realOwnerAuthReady() || isOwnerOsDemoMode() ? null : AUTH_BLOCKER_MESSAGE,
  });
}

export async function POST(request: NextRequest) {
  let body: { owner?: string; key?: string; demo?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const owner = body.owner?.trim() as OwnerId | undefined;
  if (owner !== "cesar" && owner !== "alexis") {
    return NextResponse.json({ error: "Choose Cesar or Alexis." }, { status: 400 });
  }

  // Old owner-key path is retired — reject any key attempts.
  if (body.key != null && String(body.key).length > 0) {
    return NextResponse.json(
      { error: "Owner keys are no longer accepted. Use demo role sign-in or a magic link." },
      { status: 401 },
    );
  }

  if (isOwnerOsDemoMode()) {
    const response = NextResponse.json({
      ok: true,
      owner,
      demoMode: true,
      note: "DEMO session — isolated sample data only",
    });
    setOwnerSessionCookie(response, owner);
    return response;
  }

  if (!realOwnerAuthReady()) {
    return NextResponse.json(
      {
        error: AUTH_BLOCKER_MESSAGE,
        blocker: true,
      },
      { status: 503 },
    );
  }

  // Magic-link redeem path will land here once email/SMS channel is verified.
  return NextResponse.json(
    { error: "Magic link redeem is not implemented yet.", blocker: true },
    { status: 501 },
  );
}

export async function DELETE(request: NextRequest) {
  if (!getOwnerFromRequest(request)) return unauthorizedOwnerResponse();
  const response = NextResponse.json({ ok: true });
  clearOwnerSessionCookie(response);
  return response;
}
