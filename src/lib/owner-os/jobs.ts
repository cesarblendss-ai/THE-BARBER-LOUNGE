import { newId, readOwnerStore, writeOwnerStore } from "@/lib/owner-os/store";
import { getLatestImport, getOverdueTasks, getTodayTasks } from "@/lib/owner-os/tools";
import type { AgentRun, OwnerId } from "@/lib/owner-os/types";

/** Manual run-now daily review — not a fake browser interval scheduler. */
export async function runDailyReviewNow(owner: OwnerId): Promise<AgentRun> {
  const store = await readOwnerStore();
  const run: AgentRun = {
    id: newId("run"),
    agent: "executive_review",
    trigger: "manual",
    state: "running",
    ownerScope: owner,
    startedAt: new Date().toISOString(),
    inputSummary: "Run-now daily review",
    toolEvents: [],
    proposalIds: [],
    simulated: store.isDemo,
  };
  store.agentRuns.unshift(run);

  try {
    const today = await getTodayTasks(owner);
    const overdue = await getOverdueTasks(owner);
    const latest = await getLatestImport(owner);
    for (const t of [today, overdue, latest]) {
      run.toolEvents.push({
        at: new Date().toISOString(),
        tool: t.tool,
        ok: t.ok,
        detail: t.detail,
      });
    }

    const overdueCount =
      (overdue.data as { overdue?: unknown[] } | undefined)?.overdue?.length ?? 0;
    const summary = [
      `Daily review for ${owner}`,
      today.detail,
      overdue.detail,
      latest.detail,
      store.isDemo ? "DEMO data" : "Live store",
    ].join(" · ");

    run.state = "succeeded";
    run.finishedAt = new Date().toISOString();
    run.outputSummary = summary;

    store.notifications.unshift({
      id: newId("ntf"),
      kind: "agent_result",
      title: "Daily review ready",
      body: summary,
      ownerId: owner,
      href: "/owner/assistant",
      relatedId: run.id,
      createdAt: new Date().toISOString(),
    });

    if (overdueCount > 0) {
      store.notifications.unshift({
        id: newId("ntf"),
        kind: "overdue",
        title: `${overdueCount} overdue item(s)`,
        body: "Open Today to clear overdue work with evidence.",
        ownerId: owner,
        href: "/owner",
        createdAt: new Date().toISOString(),
      });
    }

    await writeOwnerStore(store);
    return run;
  } catch (err) {
    run.state = "failed";
    run.finishedAt = new Date().toISOString();
    run.error = err instanceof Error ? err.message : "Daily review failed";
    await writeOwnerStore(store);
    return run;
  }
}
