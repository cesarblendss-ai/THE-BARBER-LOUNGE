import { createHash } from "crypto";
import { advanceNextRun, defaultSchedules } from "@/lib/owner-os/schedules";
import { newId, readOwnerStore, writeOwnerStore } from "@/lib/owner-os/store";
import { getLatestImport, getOverdueTasks, getTodayTasks, getPerformance } from "@/lib/owner-os/tools";
import type { AgentRun, OwnerId, OwnerOsStore } from "@/lib/owner-os/types";

export { defaultSchedules } from "@/lib/owner-os/schedules";

function dayKeyLA(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function idempotency(parts: string[]): string {
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 24);
}

async function ensureSchedules(store: OwnerOsStore): Promise<OwnerOsStore> {
  if (store.schedules?.length) return store;
  store.schedules = defaultSchedules();
  await writeOwnerStore(store);
  return readOwnerStore();
}

async function upsertRun(run: AgentRun): Promise<void> {
  const store = await readOwnerStore();
  const idx = store.agentRuns.findIndex((r) => r.id === run.id);
  if (idx >= 0) store.agentRuns[idx] = run;
  else store.agentRuns.unshift(run);
  await writeOwnerStore(store);
}

async function findSucceeded(key: string): Promise<AgentRun | null> {
  const store = await readOwnerStore();
  return store.agentRuns.find((r) => r.idempotencyKey === key && r.state === "succeeded") ?? null;
}

/** Manual or scheduled daily review — persists results + notifications. */
export async function runDailyReviewNow(
  owner: OwnerId,
  opts?: { trigger?: AgentRun["trigger"]; scheduleId?: string | null; idempotencyKey?: string },
): Promise<AgentRun> {
  const trigger = opts?.trigger ?? "manual";
  const key =
    opts?.idempotencyKey ??
    idempotency(["daily_review", owner, dayKeyLA(), trigger === "manual" ? newId("once") : "sched"]);

  const prior = await findSucceeded(key);
  if (prior) return prior;

  const store0 = await readOwnerStore();
  const run: AgentRun = {
    id: newId("run"),
    agent: "executive_review",
    trigger,
    state: "running",
    ownerScope: owner,
    startedAt: new Date().toISOString(),
    inputSummary: "Daily review",
    toolEvents: [],
    proposalIds: [],
    simulated: store0.isDemo,
    attempts: 1,
    idempotencyKey: key,
    scheduleId: opts?.scheduleId ?? null,
  };
  await upsertRun(run);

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
      store0.isDemo ? "DEMO data" : "Live store",
    ].join(" · ");

    run.state = "succeeded";
    run.finishedAt = new Date().toISOString();
    run.outputSummary = summary;
    await upsertRun(run);

    const store = await readOwnerStore();
    store.notifications.unshift({
      id: newId("ntf"),
      kind: "agent_result",
      title: "Daily review ready",
      body: summary,
      ownerId: owner,
      href: "/owner",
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
    await upsertRun(run);
    return run;
  }
}

export async function runOverdueScan(
  owner: OwnerId,
  opts?: { trigger?: AgentRun["trigger"]; scheduleId?: string | null },
): Promise<AgentRun> {
  const key = idempotency(["overdue_scan", owner, dayKeyLA(), opts?.scheduleId ?? "manual"]);
  const prior = await findSucceeded(key);
  if (prior) return prior;

  const store0 = await readOwnerStore();
  const run: AgentRun = {
    id: newId("run"),
    agent: "operations",
    trigger: opts?.trigger ?? "schedule",
    state: "running",
    ownerScope: owner,
    startedAt: new Date().toISOString(),
    inputSummary: "Overdue scan",
    toolEvents: [],
    proposalIds: [],
    simulated: store0.isDemo,
    attempts: 1,
    idempotencyKey: key,
    scheduleId: opts?.scheduleId ?? null,
  };
  await upsertRun(run);

  try {
    const overdue = await getOverdueTasks(owner);
    run.toolEvents.push({
      at: new Date().toISOString(),
      tool: overdue.tool,
      ok: overdue.ok,
      detail: overdue.detail,
    });
    const count = (overdue.data as { overdue?: unknown[] } | undefined)?.overdue?.length ?? 0;
    run.state = "succeeded";
    run.finishedAt = new Date().toISOString();
    run.outputSummary = `${count} overdue for ${owner}`;
    await upsertRun(run);

    if (count > 0) {
      const store = await readOwnerStore();
      store.notifications.unshift({
        id: newId("ntf"),
        kind: "overdue",
        title: `Overdue scan: ${count}`,
        body: overdue.detail,
        ownerId: owner,
        href: "/owner",
        relatedId: run.id,
        createdAt: new Date().toISOString(),
      });
      await writeOwnerStore(store);
    }
    return run;
  } catch (err) {
    run.state = "failed";
    run.finishedAt = new Date().toISOString();
    run.error = err instanceof Error ? err.message : "Overdue scan failed";
    await upsertRun(run);
    return run;
  }
}

export async function runWeeklyPerformance(
  owner: OwnerId,
  opts?: { trigger?: AgentRun["trigger"]; scheduleId?: string | null },
): Promise<AgentRun> {
  const key = idempotency(["weekly_performance", owner, dayKeyLA(), opts?.scheduleId ?? "manual"]);
  const prior = await findSucceeded(key);
  if (prior) return prior;

  const store0 = await readOwnerStore();
  const run: AgentRun = {
    id: newId("run"),
    agent: "performance",
    trigger: opts?.trigger ?? "schedule",
    state: "running",
    ownerScope: owner,
    startedAt: new Date().toISOString(),
    inputSummary: "Weekly performance digest",
    toolEvents: [],
    proposalIds: [],
    simulated: store0.isDemo,
    attempts: 1,
    idempotencyKey: key,
    scheduleId: opts?.scheduleId ?? null,
  };
  await upsertRun(run);

  try {
    const perf = await getPerformance(owner, null);
    run.toolEvents.push({
      at: new Date().toISOString(),
      tool: perf.tool,
      ok: perf.ok,
      detail: perf.detail,
    });
    run.state = "succeeded";
    run.finishedAt = new Date().toISOString();
    run.outputSummary = `Weekly performance · ${perf.detail}`;
    await upsertRun(run);

    const store = await readOwnerStore();
    store.notifications.unshift({
      id: newId("ntf"),
      kind: "agent_result",
      title: "Weekly performance digest",
      body: run.outputSummary!,
      ownerId: owner,
      href: "/owner/performance",
      relatedId: run.id,
      createdAt: new Date().toISOString(),
    });
    await writeOwnerStore(store);
    return run;
  } catch (err) {
    run.state = "failed";
    run.finishedAt = new Date().toISOString();
    run.error = err instanceof Error ? err.message : "Weekly performance failed";
    await upsertRun(run);
    return run;
  }
}

async function markScheduleResult(scheduleId: string, run: AgentRun): Promise<void> {
  const store = await readOwnerStore();
  const s = store.schedules.find((x) => x.id === scheduleId);
  if (!s) return;
  s.lastRunAt = new Date().toISOString();
  s.lastRunId = run.id;
  s.lastError = run.state === "failed" ? run.error ?? "failed" : null;
  s.nextRunAt = advanceNextRun(s.kind);
  await writeOwnerStore(store);
}

/**
 * Process due schedules once. Invoke from `scripts/owner-os-worker.ts` or Settings → Tick schedules.
 * Not a browser setInterval. Production cron remains a documented deploy blocker.
 */
export async function tickDueSchedules(asOwner: OwnerId = "alexis"): Promise<{
  ran: AgentRun[];
  skipped: string[];
}> {
  let store = await ensureSchedules(await readOwnerStore());
  const now = Date.now();
  const ran: AgentRun[] = [];
  const skipped: string[] = [];

  // Snapshot due ids so concurrent writes don't confuse iteration
  const dueIds = store.schedules
    .filter((s) => s.enabled && !s.paused && s.nextRunAt && new Date(s.nextRunAt).getTime() <= now)
    .map((s) => s.id);

  for (const id of store.schedules.map((s) => s.id)) {
    if (!dueIds.includes(id)) {
      const s = store.schedules.find((x) => x.id === id)!;
      if (!s.enabled || s.paused) skipped.push(`${id}:paused`);
      else skipped.push(`${id}:not_due`);
    }
  }

  for (const scheduleId of dueIds) {
    store = await readOwnerStore();
    const sched = store.schedules.find((s) => s.id === scheduleId);
    if (!sched) continue;

    let run: AgentRun;
    if (sched.kind === "daily_review") {
      run = await runDailyReviewNow(asOwner, {
        trigger: "schedule",
        scheduleId: sched.id,
        idempotencyKey: idempotency(["daily_review", asOwner, dayKeyLA(), sched.id]),
      });
    } else if (sched.kind === "overdue_scan") {
      run = await runOverdueScan(asOwner, { trigger: "schedule", scheduleId: sched.id });
    } else {
      run = await runWeeklyPerformance(asOwner, { trigger: "schedule", scheduleId: sched.id });
    }
    ran.push(run);
    await markScheduleResult(sched.id, run);
  }

  // Heartbeat even when nothing was due — proves worker ran
  const after = await readOwnerStore();
  after.workerHeartbeatAt = new Date().toISOString();
  await writeOwnerStore(after);

  return { ran, skipped };
}
