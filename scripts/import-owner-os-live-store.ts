/**
 * Optional one-time migration before any real sign-in. Requires an approved
 * backup of the actual live store, never demo data. Refuses to overwrite.
 * Apply the schema to a dedicated Owner OS DB first. Run with --apply explicitly.
 */
import { readFile } from "node:fs/promises";
import { ownerDb } from "../src/lib/owner-os/database";
import { migrateOwnerStore } from "../src/lib/owner-os/migrate";
import type { OwnerOsStore } from "../src/lib/owner-os/types";
async function main() {
  const [path, flag] = process.argv.slice(2);
  if (!path || flag !== "--apply") throw new Error("Usage: tsx scripts/import-owner-os-live-store.ts <approved-backup.json> --apply");
  const parsed = JSON.parse(await readFile(path, "utf8")) as OwnerOsStore;
  if (parsed.isDemo !== false || parsed.version !== 1 ||
      !Array.isArray(parsed.tasks) || !Array.isArray(parsed.roster) || !Array.isArray(parsed.metrics)) {
    throw new Error("Refusing to import unrecognized or demo workspace data.");
  }
  const store = migrateOwnerStore(parsed);
  const count = await ownerDb().$executeRaw`INSERT INTO owner_os_workspace (id, payload)
    VALUES (1, ${JSON.stringify(store)}::jsonb) ON CONFLICT (id) DO NOTHING`;
  if (count !== 1) throw new Error("Workspace already initialized; no data changed.");
  console.log("Approved live workspace imported.");
}
main().catch(() => { console.error("Import failed or workspace already exists; no overwrite attempted."); process.exitCode = 1; })
  .finally(async () => { if (process.env.OWNER_OS_DATABASE_URL) await ownerDb().$disconnect(); });
