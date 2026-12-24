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
  console.log("  ✓ metrics formulas + null≠0");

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

  const openTask = alexisTasks.find((t) => t.status === "open" && !t.cesarPrivate);
  assert.ok(openTask);
  let blockedThrew = false;
  try {
    await updateTaskStatus({ taskId: openTask!.id, owner: "alexis", status: "blocked" });
  } catch {
    blockedThrew = true;
  }
  assert.equal(blockedThrew, true);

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
  });
  assert.equal(denied, null);
  console.log("  ✓ Alexis cannot complete Cesar-private");

  const samplePath = path.join(process.cwd(), "scripts/fixtures/owner-os-metrics-sample.csv");
  const csv = await fs.readFile(samplePath, "utf8");
  const parsed = parseMetricsCsv(csv);
  assert.ok(parsed.rows.length >= 5);
  assert.equal(parsed.rows.find((r) => r.barberId === "sebas")?.rebookingOffers, null);

  const preview = await previewImport(csv, "cesar", "sample.csv");
  const batch1 = await confirmImport(preview.batch.id, preview.rows, "cesar");
  assert.ok((batch1!.acceptedCount ?? 0) > 0);
  const preview2 = await previewImport(csv, "cesar", "sample-again.csv");
  assert.ok(preview2.duplicates.length > 0);
  const batch2 = await confirmImport(preview2.batch.id, preview2.rows, "cesar");
  assert.equal(batch2?.acceptedCount, 0);
  assert.equal(metricsIdempotencyKey({ date: "2026-12-22", barberId: "alexis", source: "booksy_agg" }).length, 24);
  console.log("  ✓ CSV import + duplicate detection");

  console.log("\nAll Owner OS tests passed.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
