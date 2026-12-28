import { PrismaClient } from "@prisma/client";
const globalForOwnerDb = globalThis as unknown as { ownerOsDb?: PrismaClient };

/** Never resolve or fall back to the public booking database. Provision separately. */
export function ownerDb(): PrismaClient {
  const url = process.env.OWNER_OS_DATABASE_URL?.trim();
  if (!url) throw new Error("Owner OS storage is not configured");
  if (!globalForOwnerDb.ownerOsDb) {
    // Keep Prisma errors out of logs; auth catches and reports a generic failure.
    globalForOwnerDb.ownerOsDb = new PrismaClient({ datasourceUrl: url, log: [] });
  }
  return globalForOwnerDb.ownerOsDb;
}
