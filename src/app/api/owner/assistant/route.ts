import { NextRequest, NextResponse } from "next/server";

import { listThreadsForOwner, runAssistantTurn } from "@/lib/owner-os/assistant";
import { getOwnerFromRequest, unauthorizedOwnerResponse } from "@/lib/owner-os/auth";
import { assertSameOrigin } from "@/lib/owner-os/csrf";
import { readOwnerStore } from "@/lib/owner-os/store";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const owner = await getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const threads = await listThreadsForOwner(owner);
  const store = await readOwnerStore();
  return NextResponse.json({
    owner,
    isDemo: store.isDemo,
    openaiConnected: Boolean(process.env.OPENAI_API_KEY?.trim()),
    threads: threads.map((t) => ({
      id: t.id,
      title: t.title,
      updatedAt: t.updatedAt,
      messageCount: t.messages.length,
    })),
  });
}

export async function POST(request: NextRequest) {
  const owner = await getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const csrf = assertSameOrigin(request);
  if (csrf) return NextResponse.json({ error: csrf }, { status: 403 });

  let body: { message?: string; threadId?: string | null };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    const result = await runAssistantTurn({
      owner,
      threadId: body.threadId,
      message: body.message ?? "",
    });
    return NextResponse.json({
      threadId: result.thread.id,
      reply: result.reply,
      messages: result.thread.messages.slice(-20),
      toolResults: result.toolResults,
      simulated: result.simulated,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Assistant failed" },
      { status: 400 },
    );
  }
}
