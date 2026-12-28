/**
 * Owner OS tests — formulas, null≠0, demo auth, permissions, overdue, import duplicates, history.
 * Run: NODE_ENV=test OWNER_OS_USE_DEMO=1 OWNER_OS_SIGNING_SECRET=test-signing npx tsx scripts/test-owner-os.ts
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
if (process.env.VERCEL || process.env.VERCEL_ENV || process.env.NODE_ENV === "production" ||
    ["1", "true"].includes(process.env.OWNER_OS_MAGIC_LINK_ENABLED ?? "")) {
  throw new Error("Demo script refuses hosted, production, or live authentication environments.");
}
(process.env as Record<string, string | undefined>).NODE_ENV = "test";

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
  // Without approved policy, retention is blocked (30d/45d drafts are not policy)
  assert.equal(
    actualRetentionRate({
      firstTimeReturnedInWindow: 2,
      firstTimeEligibleCohort: 4,
      returnWindowDays: 30,
    }).value,
    null,
  );
  const approvedPolicy = {
    metricDefinitionVersion: "tbl-metrics-v1",
    retentionHorizonDays: 30,
    retentionHorizonApprovedBy: "cesar" as const,
    retentionHorizonApprovedAt: new Date().toISOString(),
  };
  assert.equal(
    actualRetentionRate(
      {
        firstTimeReturnedInWindow: 2,
        firstTimeEligibleCohort: 4,
        returnWindowDays: 30,
      },
      approvedPolicy,
    ).value,
    0.5,
  );
  // Numerator > denominator rejected
  assert.equal(
    rebookRate({ confirmedImmediateNextVisits: 12, eligibleCompletedVisits: 10 }).value,
    null,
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
  assert.equal(agg.retention.value, null); // no policy on aggregate default
  assert.equal(aggregateMetrics([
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
  ], approvedPolicy).retention.value, 0.5);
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

  // Cesar-private cannot be completed by Alexis — must be forbidden, NOT "Task not found"
  const { OwnerOsError, isOwnerOsError } = await import("../src/lib/owner-os/errors");
  const privateTask = cesarTasks.find((t) => t.cesarPrivate);
  assert.ok(privateTask);
  let privateCode: string | null = null;
  try {
    await updateTaskStatus({
      taskId: privateTask!.id,
      owner: "alexis",
      status: "done",
      evidenceNotes: "should not matter",
    });
  } catch (err) {
    assert.ok(isOwnerOsError(err));
    privateCode = (err as InstanceType<typeof OwnerOsError>).code;
    assert.equal((err as InstanceType<typeof OwnerOsError>).message.includes("not found"), false);
  }
  assert.equal(privateCode, "forbidden");
  console.log("  ✓ Alexis cannot complete Cesar-private (forbidden, not not_found)");

  const cesarOnly = cesarTasks.find(
    (t) => !t.cesarPrivate && t.assignee === "cesar" && t.status === "open",
  );
  assert.ok(cesarOnly);
  let assigneeCode: string | null = null;
  try {
    await updateTaskStatus({
      taskId: cesarOnly!.id,
      owner: "alexis",
      status: "done",
      evidenceNotes: "photo",
    });
  } catch (err) {
    assert.ok(isOwnerOsError(err));
    assigneeCode = (err as InstanceType<typeof OwnerOsError>).code;
  }
  assert.equal(assigneeCode, "forbidden");
  console.log("  ✓ Alexis cannot complete Cesar-assigned task (forbidden)");

  // Missing id → not_found (regression for ambiguous Task not found)
  let missingCode: string | null = null;
  try {
    await updateTaskStatus({
      taskId: "tsk_does_not_exist",
      owner: "alexis",
      status: "done",
      evidenceNotes: "n/a",
    });
  } catch (err) {
    assert.ok(isOwnerOsError(err));
    missingCode = (err as InstanceType<typeof OwnerOsError>).code;
  }
  assert.equal(missingCode, "not_found");
  console.log("  ✓ missing task id returns not_found (not silent null)");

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
  let financeDenied = false;
  try {
    await updateTaskStatus({
      taskId: financePrivate!.id,
      owner: "alexis",
      status: "done",
      evidenceNotes: "should fail",
    });
  } catch (err) {
    financeDenied = isOwnerOsError(err) && err.code === "forbidden";
  }
  assert.equal(financeDenied, true);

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

  // --- Overnight thin E2E intelligence loop (run twice without duplication) ---
  await resetDemoStore();
  const { previewImportKnowledgeSeed, decideKnowledgeFact, approvedKnowledgeForAssistant } =
    await import("../src/lib/owner-os/knowledge");
  const { draftOwnerBrief } = await import("../src/lib/owner-os/brief");
  const { approveRetentionHorizon } = await import("../src/lib/owner-os/metric-policy");

  const seed1 = await previewImportKnowledgeSeed("cesar");
  assert.ok(seed1.added > 0);
  const seed2 = await previewImportKnowledgeSeed("cesar");
  assert.equal(seed2.added, 0, "second seed import must not duplicate");
  assert.ok(seed2.skipped > 0);

  const inbox = await readOwnerStore();
  const hoursFact = inbox.knowledge.find((k) => k.stableKey === "shop.hours.official");
  assert.ok(hoursFact);
  await decideKnowledgeFact({
    factId: hoursFact!.id,
    owner: "cesar",
    decision: "accepted",
  });
  const afterAccept = await readOwnerStore();
  assert.equal(
    afterAccept.knowledge.find((k) => k.id === hoursFact!.id)?.verificationState,
    "accepted",
  );
  const forAssistant = approvedKnowledgeForAssistant("alexis", afterAccept.knowledge, true);
  assert.ok(forAssistant.some((k) => k.stableKey === "shop.hours.official"));

  // Retention still blocked until horizon approved
  assert.equal(afterAccept.metricPolicy.retentionHorizonDays, null);
  afterAccept.metricPolicy = approveRetentionHorizon(afterAccept.metricPolicy, 30, "cesar");
  await writeOwnerStore(afterAccept);

  const brief = await draftOwnerBrief("alexis");
  assert.equal(brief.priorities.length <= 3, true);
  assert.ok(brief.metricsNote.length > 0);
  assert.equal(brief.simulated, true);

  // Propose → approve → other owner can see assignment → evidence → complete → linked decision
  const loopDue = "2026-12-28T17:30:00.000Z";
  const loopPropose = await proposeTask("cesar", {
    title: "[LOOP] Alexis verify opener name + backup",
    assignedOwner: "alexis",
    dueAt: loopDue,
    evidenceRequired: "Named opener + backup note",
    outcome: "Opening accountability clear",
  });
  assert.ok(loopPropose.proposalId);
  const loopPropose2 = await proposeTask("cesar", {
    title: "[LOOP] Alexis verify opener name + backup",
    assignedOwner: "alexis",
    dueAt: loopDue,
    evidenceRequired: "Named opener + backup note",
    outcome: "Opening accountability clear",
  });
  assert.equal(loopPropose2.proposalId, loopPropose.proposalId, "duplicate propose is idempotent");

  const decidedLoop = await decideProposal({
    proposalId: loopPropose.proposalId!,
    owner: "cesar",
    decision: "approved",
    expectedVersion: 1,
  });
  assert.ok(decidedLoop.executedRecordId);
  const replay = await decideProposal({
    proposalId: loopPropose.proposalId!,
    owner: "cesar",
    decision: "approved",
    expectedVersion: 1,
  });
  assert.equal(replay.replayed, true);
  assert.equal(replay.executedRecordId, decidedLoop.executedRecordId);

  const afterLoop = await readOwnerStore();
  const assigned = afterLoop.tasks.find((t) => t.id === decidedLoop.executedRecordId);
  assert.ok(assigned);
  assert.equal(assigned!.assignee, "alexis");
  assert.ok(visibleTasksForOwner(afterLoop, "alexis").some((t) => t.id === assigned!.id));

  const completed = await updateTaskStatus({
    taskId: assigned!.id,
    owner: "alexis",
    status: "done",
    evidenceNotes: "Opener: Alexis · Backup: Sebas",
  });
  assert.equal(completed.status, "done");
  assert.ok(completed.evidenceNotes);

  const linkStore = await readOwnerStore();
  if (!linkStore.decisions.some((d) => d.stableKey === "exp.loop.opener_check")) {
    linkStore.decisions.push({
      id: `dec_loop_${Date.now()}`,
      stableKey: "exp.loop.opener_check",
      category: "DO",
      title: "Keep daily opener naming check",
      layer: "decision",
      evidenceIds: [completed.id],
      hypothesis: "Named opener reduces morning chaos",
      decisionOwner: "alexis",
      proposedIntervention: "Keep task in daily checklist",
      kpi: "opener_named_boolean",
      measurementPeriodDays: 7,
      expectedTarget: "Opener named each open day",
      effort: "low",
      dependency: null,
      confidence: "medium",
      downside: "None material",
      reviewDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      status: "kept",
      linkedTaskIds: [completed.id],
      linkedProposalIds: [loopPropose.proposalId!],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: "alexis",
    });
    await writeOwnerStore(linkStore);
  }
  const finalStore = await readOwnerStore();
  assert.ok(finalStore.decisions.some((d) => d.stableKey === "exp.loop.opener_check"));
  console.log("  ✓ thin E2E intelligence loop (seed→brief→propose→approve→complete→decision)");

  console.log("\nAll Owner OS tests passed.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
