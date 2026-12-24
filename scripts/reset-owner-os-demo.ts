/**
 * Reset the isolated Owner OS demo workspace (synthetic data only).
 * Does not touch live store.json.
 *
 *   OWNER_OS_USE_DEMO=1 OWNER_OS_SIGNING_SECRET=test-signing-secret npm run owner-os:reset-demo
 */
import { promises as fs } from "node:fs";
import path from "node:path";

process.env.OWNER_OS_USE_DEMO = "1";
process.env.OWNER_OS_SIGNING_SECRET =
  process.env.OWNER_OS_SIGNING_SECRET || "test-signing-secret";
delete process.env.VERCEL_ENV;

async function main() {
  const { seedDemoOwnerStore } = await import("../src/lib/owner-os/seed");
  const { writeOwnerStore, readOwnerStore } = await import("../src/lib/owner-os/store");
  const demoDir = path.join(process.cwd(), "data", "owner-os", "demo");
  await fs.mkdir(demoDir, { recursive: true });
  await writeOwnerStore(seedDemoOwnerStore());
  const store = await readOwnerStore();
  console.log(
    JSON.stringify(
      {
        ok: true,
        isDemo: store.isDemo,
        tasks: store.tasks.length,
        metrics: store.metrics.length,
        recruits: store.recruits.length,
        schedules: store.schedules.length,
        path: "data/owner-os/demo/store.json",
        note: "Live data/owner-os/store.json was not modified.",
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
