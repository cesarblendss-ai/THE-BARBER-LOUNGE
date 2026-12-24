/**
 * Owner OS tests — formulas, null≠0, demo auth, permissions, overdue, import duplicates, history.
 * Run: OWNER_OS_USE_DEMO=1 OWNER_OS_SIGNING_SECRET=test-signing npx tsx scripts/test-owner-os.ts
 */
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import path from "node:path";

import {
  createOwnerSessionToken,
  isOwnerOsDemoMode,
  parseOwnerSessionToken,
  sessionMaxAgeSeconds,
} from "../src/lib/owner-os/auth";
import {
  actualRetentionRate,
  aggregateMetrics,
  offerRate,
  rebookRate,
  sumNullable,
} from "../src/lib/owner-os/metrics";
import {
  confirmImport,
  metricsIdempotencyKey,
  parseMetricsCsv,
  previewImport,
  readOwnerStore,
  updateTaskStatus,
  visibleTasksForOwner,
  writeOwnerStore,
} from "../src/lib/owner-os/store";
import { seedDemoOwnerStore } from "../src/lib/owner-os/seed";
import { isOverdue, tasksForHome } from "../src/lib/owner-os/today";

process.env.OWNER_OS_USE_DEMO = "1";
process.env.OWNER_OS_SIGNING_SECRET = process.env.OWNER_OS_SIGNING_SECRET || "test-signing-secret";
delete process.env.VERCEL_ENV;

async function resetDemoStore() {
  const demoPath = path.join(process.cwd(), "data", "owner-os", "demo", "store.json");
  await fs.mkdir(path.dirname(demoPath), { recursive: true });
  await writeOwnerStore(seedDemoOwnerStore());
}

async function main() {
  console.log("Owner OS tests…");

  assert.equal(isOwnerOsDemoMode(), true);
  assert.ok(sessionMaxAgeSeconds() === 60 * 60 * 12 || sessionMaxAgeSeconds() > 0);
  console.log("  ✓ demo gate");

  // --- metrics formulas / null ≠ 0 ---
  assert.equal(rebookRate({ confirmedImmediateNextVisits: 5, eligibleCompletedVisits: 10 }).value, 0.5);
  assert.equal(offerRate({ rebookingOffers: null, eligibleCompletedVisits: 10 }).value, null);
  assert.equal(offerRate({ rebookingOffers: 0, eligibleCompletedVisits: 10 }).value, 0);
  assert.equal(sumNullable([null, null]), null);
  assert.equal(sumNullable([null, 2, 3]), 5);
  assert.equal(
    actualRetentionRate({
      firstTimeReturnedInWindow: 2,
      firstTimeEligibleCohort: 4,
      returnWindowDays: 30,
    }).value,
    0.5,
  );
  const agg = aggregateMetrics([
    {
      id: "a",
      date: "2026-12-22",
      barberId: "sebas",
      source: "t",
      eligibleCompletedVisits: 6,
      rebookingOffers: null,
      confirmedImmediateNextVisits: 3,
      newClients: 1,
      returningClients: 5,
      cancellations: null,
      noShows: 1,
      availableSlots: 8,
      contentPosted: 1,
      productsSold: 2,
      approvedPhotos: null,
      firstTimeEligibleCohort: 4,
      firstTimeReturnedInWindow: 2,
      returnWindowDays: 30,
      importedAt: new Date().toISOString(),
      importBatchId: null,
    },
  ]);
  assert.equal(agg.offer.value, null);
  assert.equal(agg.rebook.value, 0.5);
  assert.equal(agg.retention.value, 0.5);
  // Immature cohort: rebook can exist while retention is unavailable — never equate
  const immature = aggregateMetrics([
    {
      id: "b",
      date: "2026-12-22",
      barberId: "rami",
      source: "t",
      eligibleCompletedVisits: 10,
      rebookingOffers: 8,
      confirmedImmediateNextVisits: 4,
      newClients: 3,
      returningClients: 7,
      cancellations: 0,
      noShows: 0,
      availableSlots: 12,
      contentPosted: 0,
      productsSold: 0,
      approvedPhotos: 0,
      firstTimeEligibleCohort: null,
      firstTimeReturnedInWindow: null,
      returnWindowDays: null,
      importedAt: new Date().toISOString(),
      importBatchId: null,
    },
  ]);
  assert.equal(immature.rebook.value, 0.4);
  assert.equal(immature.retention.value, null);
  assert.ok(immature.retention.unavailableReason);
  assert.notEqual(immature.rebook.value, immature.retention.value);
  console.log("  ✓ metrics formulas + null≠0 + rebook≠retention");

  // --- session ---
  const token = createOwnerSessionToken("alexis");
  assert.equal(parseOwnerSessionToken(token), "alexis");
  assert.equal(parseOwnerSessionToken("tampered.token.here"), null);
  console.log("  ✓ signed session");

  await resetDemoStore();
  const store = await readOwnerStore();
  assert.equal(store.isDemo, true);

  const cesarTasks = visibleTasksForOwner(store, "cesar");
  const alexisTasks = visibleTasksForOwner(store, "alexis");
  assert.ok(cesarTasks.some((t) => t.cesarPrivate));
  assert.ok(!alexisTasks.some((t) => t.cesarPrivate));
  console.log("  ✓ cesarPrivate permission filter");

  const overdue = store.tasks.find((t) => t.title.includes("Overdue"));
  assert.ok(overdue);
  assert.equal(isOverdue(overdue!), true);
  assert.ok(tasksForHome(alexisTasks, "alexis").overdue.length >= 1);
  console.log("  ✓ overdue rules");

  const openTask = alexisTasks.find(
    (t) => t.status === "open" && !t.cesarPrivate && t.assignee === "alexis" && t.recurrence === "weekly",
  );
  assert.ok(openTask);
  let blockedThrew = false;
  try {
    await updateTaskStatus({ taskId: openTask!.id, owner: "alexis", status: "blocked" });
  } catch {
    blockedThrew = true;
  }
  assert.equal(blockedThrew, true);

  let evidenceThrew = false;
  try {
    await updateTaskStatus({ taskId: openTask!.id, owner: "alexis", status: "done" });
  } catch {
    evidenceThrew = true;
  }
  assert.equal(evidenceThrew, true);
  console.log("  ✓ done without evidence rejected");

  await updateTaskStatus({
    taskId: openTask!.id,
    owner: "alexis",
    status: "blocked",
    blockedReason: "No backup opener",
    blockedNextAction: "Text Sebas for cover",
  });
  const done = await updateTaskStatus({
    taskId: openTask!.id,
    owner: "alexis",
    status: "done",
    note: "Resolved",
    evidenceNotes: "Checked towels",
  });
  assert.equal(done?.status, "done");
  assert.ok(done?.completedAt);
  assert.equal(done?.evidenceNotes, "Checked towels");
  const historyLen = done!.history.length;
  await updateTaskStatus({
    taskId: openTask!.id,
    owner: "alexis",
    status: "open",
    note: "Reopened for audit",
  });
  const reopenedStore = await readOwnerStore();
  const reopened = reopenedStore.tasks.find((t) => t.id === openTask!.id);
  assert.ok((reopened?.history.length ?? 0) > historyLen);
  console.log("  ✓ blocked rules + completion history");

  // Cesar-private cannot be completed by Alexis
  const privateTask = cesarTasks.find((t) => t.cesarPrivate);
  assert.ok(privateTask);
  const denied = await updateTaskStatus({
    taskId: privateTask!.id,
    owner: "alexis",
    status: "done",
    evidenceNotes: "should not matter",
  });
  assert.equal(denied, null);
  console.log("  ✓ Alexis cannot complete Cesar-private");

  const cesarOnly = cesarTasks.find(
    (t) => !t.cesarPrivate && t.assignee === "cesar" && t.status === "open",
  );
  assert.ok(cesarOnly);
  const assigneeDenied = await updateTaskStatus({
    taskId: cesarOnly!.id,
    owner: "alexis",
    status: "done",
    evidenceNotes: "photo",
  });
  assert.equal(assigneeDenied, null);
  console.log("  ✓ Alexis cannot complete Cesar-assigned task");

  const daily = alexisTasks.find(
    (t) => t.recurrence === "daily" && t.status === "open" && t.assignee === "alexis",
  );
  assert.ok(daily);
  const beforeCount = (await readOwnerStore()).tasks.length;
  await updateTaskStatus({
    taskId: daily!.id,
    owner: "alexis",
    status: "done",
    evidenceNotes: "Floor checked",
  });
  const afterDaily = await readOwnerStore();
  assert.ok(afterDaily.tasks.length > beforeCount);
  assert.ok(
    afterDaily.tasks.some(
      (t) =>
        t.status === "open" &&
        t.recurrence === "daily" &&
        t.title === daily!.title &&
        t.id !== daily!.id,
    ),
  );
  console.log("  ✓ daily recurrence spawns next occurrence");

  const samplePath = path.join(process.cwd(), "scripts/fixtures/owner-os-metrics-sample.csv");
  const csv = await fs.readFile(samplePath, "utf8");
  const parsed = parseMetricsCsv(csv);
  assert.ok(parsed.rows.length >= 5);
  assert.equal(parsed.rows.find((r) => r.barberId === "sebas")?.rebookingOffers, null);
  assert.equal(parsed.rows.find((r) => r.barberId === "alexis")?.productsSold, 3);
  assert.equal(parsed.rows.find((r) => r.barberId === "sunny")?.productsSold, 2);
  assert.equal(parsed.rows.find((r) => r.barberId === "sebas")?.productsSold, 1);

  const preview = await previewImport(csv, "cesar", "sample.csv");
  const batch1 = await confirmImport(preview.batch.id, "cesar");
  assert.ok((batch1!.acceptedCount ?? 0) > 0);
  const preview2 = await previewImport(csv, "cesar", "sample-again.csv");
  assert.ok(preview2.duplicates.length > 0);
  const batch2 = await confirmImport(preview2.batch.id, "cesar");
  assert.equal(batch2?.acceptedCount, 0);
  assert.equal(metricsIdempotencyKey({ date: "2026-12-22", barberId: "alexis", source: "booksy_agg" }).length, 24);
  console.log("  ✓ CSV import + duplicate detection + products_sold");

  // --- agentic: propose → approve → task created; stale version rejects ---
  const { proposeTask } = await import("../src/lib/owner-os/tools");
  const { decideProposal } = await import("../src/lib/owner-os/approvals");
  const { runDailyReviewNow } = await import("../src/lib/owner-os/jobs");
  const { runAssistantTurn } = await import("../src/lib/owner-os/assistant");

  const proposed = await proposeTask("alexis", {
    title: "Verify bathroom trash and fridge",
    assignedOwner: "alexis",
    dueAt: new Date().toISOString(),
    evidenceRequired: "Photo or note",
  });
  assert.equal(proposed.ok, true);
  assert.ok(proposed.proposalId);

  let staleFailed = false;
  try {
    await decideProposal({
      proposalId: proposed.proposalId!,
      owner: "alexis",
      decision: "approved",
      expectedVersion: 999,
    });
  } catch {
    staleFailed = true;
  }
  assert.equal(staleFailed, true);

  const decided = await decideProposal({
    proposalId: proposed.proposalId!,
    owner: "alexis",
    decision: "approved",
    expectedVersion: 1,
  });
  assert.equal(decided.proposal.state, "executed");
  assert.ok(decided.executedRecordId);
  const after = await readOwnerStore();
  assert.ok(after.tasks.some((t) => t.id === decided.executedRecordId));
  console.log("  ✓ proposal approve + stale version reject");

  const run = await runDailyReviewNow("alexis");
  assert.equal(run.state, "succeeded");
  console.log("  ✓ run-now daily review");

  // --- Phase 5: durable schedules, idempotency, persisted tick results ---
  const { tickDueSchedules, runOverdueScan, runWeeklyPerformance } = await import(
    "../src/lib/owner-os/jobs"
  );
  const beforeTick = await readOwnerStore();
  assert.ok((beforeTick.schedules?.length ?? 0) >= 3, "schedules seeded on migrate");
  // Force due
  beforeTick.schedules = beforeTick.schedules.map((s) => ({
    ...s,
    enabled: true,
    paused: false,
    nextRunAt: new Date(Date.now() - 60_000).toISOString(),
  }));
  await writeOwnerStore(beforeTick);

  const tick1 = await tickDueSchedules("alexis");
  assert.ok(tick1.ran.length >= 1, "tick should execute due schedules");
  assert.ok(tick1.ran.every((r) => r.state === "succeeded" || r.state === "failed"));
  const afterTick1 = await readOwnerStore();
  for (const r of tick1.ran) {
    assert.ok(afterTick1.agentRuns.some((x) => x.id === r.id), "run persisted");
    assert.ok(r.idempotencyKey, "idempotency key set");
  }
  const tick2 = await tickDueSchedules("alexis");
  assert.equal(tick2.ran.length, 0, "second tick same day should not re-fire advanced schedules");
  // Direct overdue/weekly still idempotent per day+schedule
  const overdueA = await runOverdueScan("alexis", {
    trigger: "manual",
    scheduleId: "test_manual_overdue",
  });
  const overdueB = await runOverdueScan("alexis", {
    trigger: "manual",
    scheduleId: "test_manual_overdue",
  });
  assert.equal(overdueA.id, overdueB.id, "duplicate overdue scan returns same succeeded run");
  const weekly = await runWeeklyPerformance("alexis", { trigger: "manual" });
  assert.equal(weekly.state, "succeeded");
  assert.ok(weekly.outputSummary?.includes("Weekly performance"));
  console.log("  ✓ schedule tick + idempotency + weekly/overdue persistence");

  const turn = await runAssistantTurn({
    owner: "alexis",
    message: "What should I do today?",
  });
  assert.equal(turn.simulated, true);
  assert.ok(turn.toolResults.length >= 1);
  console.log("  ✓ simulated assistant tool path");

  const assignTurn = await runAssistantTurn({
    owner: "alexis",
    message: "Assign Alexis bathroom and fridge verification today with photo evidence.",
  });
  assert.ok(assignTurn.reply.proposalIds?.length);
  const afterAssign = await readOwnerStore();
  const pending = afterAssign.proposals.find(
    (p) => p.id === assignTurn.reply.proposalIds![0] && p.state === "proposed",
  );
  assert.ok(pending, "assistant propose_task must persist (no stale store overwrite)");
  console.log("  ✓ assistant assign proposes and persists");

  // Cesar-private playbook/tasks never leaked via Alexis assistant tools
  const { searchApprovedPlaybook } = await import("../src/lib/owner-os/tools");
  const pb = await searchApprovedPlaybook("alexis", "rent");
  assert.ok(
    !(JSON.stringify(pb.data) || "").toLowerCase().includes("christian"),
  );
  console.log("  ✓ playbook search stays clear of Cesar-private topics");

  const { parseRecruitResearchCsv, buildRecruitOutreachDraft } = await import(
    "../src/lib/owner-os/recruit-research"
  );
  const sample = `name,price_band,work_setting,public_handle,area,notes,source_url
Test Fade,$45,garage,test.fade,Antioch,garage cuts,
`;
  const parsedRecruits = parseRecruitResearchCsv(sample);
  assert.equal(parsedRecruits.errors.length, 0);
  assert.equal(parsedRecruits.rows.length, 1);
  assert.equal(parsedRecruits.rows[0].workSetting, "garage");
  const draft = buildRecruitOutreachDraft(parsedRecruits.rows[0]);
  assert.ok(draft.includes("Barber Lounge"));
  assert.ok(!/guaranteed|\$280|auto-send/i.test(draft));
  const { importRecruitResearch } = await import("../src/lib/owner-os/store");
  const imported = await importRecruitResearch(sample, "cesar");
  assert.equal(imported.accepted, 1);
  const importedAgain = await importRecruitResearch(sample, "cesar");
  assert.equal(importedAgain.duplicates, 1);
  console.log("  ✓ recruit research CSV + draft + dedupe");

  // --- Phase 6: dual-owner independence (Cesar vs Alexis) ---
  await resetDemoStore();
  const dual = await readOwnerStore();
  const cesarVisible = visibleTasksForOwner(dual, "cesar");
  const alexisVisible = visibleTasksForOwner(dual, "alexis");
  assert.ok(cesarVisible.some((t) => t.cesarPrivate), "Cesar sees private finance");
  assert.ok(!alexisVisible.some((t) => t.cesarPrivate), "Alexis never sees cesarPrivate");
  assert.ok(tasksForHome(cesarVisible, "cesar"));
  assert.ok(tasksForHome(alexisVisible, "alexis"));

  const financePrivate = cesarVisible.find((t) => t.cesarPrivate && t.status === "open");
  assert.ok(financePrivate);
  const alexisDenied = await updateTaskStatus({
    taskId: financePrivate!.id,
    owner: "alexis",
    status: "done",
    evidenceNotes: "should fail",
  });
  assert.equal(alexisDenied, null);

  const cesarDone = await updateTaskStatus({
    taskId: financePrivate!.id,
    owner: "cesar",
    status: "done",
    evidenceNotes: "Cesar verified private finance note",
  });
  assert.equal(cesarDone?.status, "done");
  const afterPrivate = await readOwnerStore();
  assert.equal(afterPrivate.tasks.find((t) => t.id === financePrivate!.id)?.status, "done");
  assert.ok(
    !visibleTasksForOwner(afterPrivate, "alexis").some((t) => t.id === financePrivate!.id),
  );

  const cesarToken = createOwnerSessionToken("cesar");
  const alexisToken = createOwnerSessionToken("alexis");
  assert.equal(parseOwnerSessionToken(cesarToken), "cesar");
  assert.equal(parseOwnerSessionToken(alexisToken), "alexis");
  assert.notEqual(cesarToken, alexisToken);

  const cesarTurn = await runAssistantTurn({
    owner: "cesar",
    message: "What should I do today?",
  });
  const alexisTurn2 = await runAssistantTurn({
    owner: "alexis",
    message: "What should I do today?",
  });
  assert.ok(cesarTurn.thread?.id);
  assert.ok(alexisTurn2.thread?.id);
  assert.notEqual(cesarTurn.thread.id, alexisTurn2.thread.id);
  const threadsStore = await readOwnerStore();
  assert.ok(threadsStore.threads.some((t) => t.id === cesarTurn.thread.id && t.ownerId === "cesar"));
  assert.ok(threadsStore.threads.some((t) => t.id === alexisTurn2.thread.id && t.ownerId === "alexis"));
  assert.ok(
    !(JSON.stringify(alexisTurn2.reply) || "").toLowerCase().includes("christian"),
    "Alexis assistant must not surface Christian rent",
  );
  console.log("  ✓ dual-owner independence + private finance + separate threads");

  console.log("\nAll Owner OS tests passed.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
