import { NextRequest, NextResponse } from "next/server";

import { getOwnerFromRequest, unauthorizedOwnerResponse } from "@/lib/owner-os/auth";
import { assertSameOrigin } from "@/lib/owner-os/csrf";
import { isOwnerOsError } from "@/lib/owner-os/errors";
import { readOwnerStore, updateTaskStatus, visibleTasksForOwner } from "@/lib/owner-os/store";
import { tasksForHome } from "@/lib/owner-os/today";
import type { TaskStatus } from "@/lib/owner-os/types";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const owner = await getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();

  const store = await readOwnerStore();
  const tasks = visibleTasksForOwner(store, owner);
  const home = tasksForHome(tasks, owner);

  return NextResponse.json({
    owner,
    isDemo: store.isDemo,
    home,
    tasks,
  });
}

export async function PATCH(request: NextRequest) {
  const owner = await getOwnerFromRequest(request);
  if (!owner) return unauthorizedOwnerResponse();
  const csrf = assertSameOrigin(request);
  if (csrf) return NextResponse.json({ error: csrf }, { status: 403 });

  let body: {
    taskId?: string;
    status?: TaskStatus;
    note?: string;
    blockedReason?: string;
    blockedNextAction?: string;
    evidenceNotes?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body.taskId || !body.status) {
    return NextResponse.json({ error: "taskId and status required" }, { status: 400 });
  }

  try {
    const task = await updateTaskStatus({
      taskId: body.taskId,
      owner,
      status: body.status,
      note: body.note,
      blockedReason: body.blockedReason,
      blockedNextAction: body.blockedNextAction,
      evidenceNotes: body.evidenceNotes,
    });
    return NextResponse.json({ task });
  } catch (error) {
    if (isOwnerOsError(error)) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.httpStatus },
      );
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Update failed" },
      { status: 400 },
    );
  }
}
