/**
 * REAL Postgres integration test with test addresses and intercepted email transport.
 * Use a fresh, disposable isolated Owner OS database with owner-os-auth-schema.sql applied.
 * Never point this at an existing database. No real mail is sent.
 */
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { ownerDb } from "../src/lib/owner-os/database";
import { hash, newToken, isOwnerOsDemoMode } from "../src/lib/owner-os/auth-config";
import { parseOwnerSessionToken, createOwnerSessionToken, LIVE_SESSION_COOKIE } from "../src/lib/owner-os/auth";
import { sessionOwner } from "../src/lib/owner-os/magic-link";
import { GET, POST, DELETE } from "../src/app/api/owner/auth/route";
import * as tasks from "../src/app/api/owner/tasks/route";
import * as knowledge from "../src/app/api/owner/knowledge/route";
import { readOwnerStore, writeOwnerStore } from "../src/lib/owner-os/store";
import { seedDemoOwnerStore } from "../src/lib/owner-os/seed";

const origin = "https://localhost:3443";
process.env.OWNER_OS_MAGIC_LINK_ENABLED = "1";
process.env.OWNER_OS_CESAR_EMAIL = "cesar@example.test";
process.env.OWNER_OS_ALEXIS_EMAIL = "alexis@example.test";
process.env.OWNER_OS_BASE_URL = origin;
process.env.OWNER_OS_RESEND_API_KEY = "test-only-intercepted";
process.env.OWNER_OS_EMAIL_FROM = "Owner OS <no-reply@example.test>";
process.env.OWNER_OS_USE_DEMO = "1";
const mail: { to: string[]; text: string }[] = [];
const originalFetch = globalThis.fetch;
globalThis.fetch = (async (url: string, init?: RequestInit) => {
  assert.equal(url, "https://api.resend.com/emails");
  mail.push(JSON.parse(String(init?.body)));
  return new Response("{}", { status: 200 });
}) as typeof fetch;

function req(method = "GET", body?: unknown, cookie?: string, from = origin, path = "/api/owner/auth") {
  return new NextRequest(origin + path, { method, headers: {
    origin: from, "content-type": "application/json", ...(cookie ? { cookie } : {}),
  }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
function getToken(index: number) {
  return mail[index].text.match(/#token=([A-Za-z0-9_-]{43})/)![1];
}
async function main() {
  // Refuse to run against non-empty DB, or any non-loopback host.
  const dbUrl = new URL(process.env.OWNER_OS_DATABASE_URL ?? "");
  assert.ok(["127.0.0.1", "localhost"].includes(dbUrl.hostname));
  const db = ownerDb();
  const count = await db.$queryRaw<{ count: bigint }[]>`SELECT
    (SELECT count(*) FROM owner_os_magic_links) + (SELECT count(*) FROM owner_os_sessions) +
    (SELECT count(*) FROM owner_os_auth_limits) + (SELECT count(*) FROM owner_os_workspace) AS count`;
  assert.equal(count[0].count, BigInt(0), "Database must be empty");
  const ready = await GET(req());
  assert.equal((await ready.json()).realAuthReady, true);
  assert.equal(isOwnerOsDemoMode(), false);
  assert.equal((await POST(req("POST", { owner: "cesar" }))).status, 400);
  assert.equal((await POST(req("POST", { action: "request", email: "cesar@example.test" }, undefined, "https://evil.example"))).status, 403);
  const unknown = await POST(req("POST", { action: "request", email: "stranger@example.test" }));
  assert.equal(unknown.status, 202);
  assert.equal(mail.length, 0);
  const responseC = await POST(req("POST", { action: "request", email: "CESAR@example.test" }));
  assert.deepEqual(await responseC.json(), await unknown.json());
  assert.equal(mail[0].to[0], "cesar@example.test");
  assert.equal((await POST(req("POST", { action: "request", email: "alexis@example.test" }))).status, 202);
  assert.equal(mail[1].to[0], "alexis@example.test");
  const cToken = getToken(0), aToken = getToken(1);
  const rawHashes = await db.$queryRaw<{ token_hash: string }[]>`SELECT token_hash FROM owner_os_magic_links`;
  assert.ok(rawHashes.some((r) => r.token_hash === hash(cToken)));
  assert.ok(rawHashes.every((r) => r.token_hash !== cToken && r.token_hash !== aToken));
  assert.equal((await POST(req("POST", { action: "redeem", token: cToken, owner: "alexis" }))).status, 400);
  const race = await Promise.all([POST(req("POST", { action: "redeem", token: cToken })), POST(req("POST", { action: "redeem", token: cToken }))]);
  assert.deepEqual(race.map(r=>r.status).sort(), [200, 401]);
  const cRes = race.find(r=>r.status===200)!;
  assert.equal((await cRes.json()).owner, "cesar");
  const cCookie = cRes.headers.get("set-cookie")!;
  for (const flag of ["HttpOnly", "Secure", "SameSite=lax", "Path=/"]) assert.ok(cCookie.toLowerCase().includes(flag.toLowerCase()));
  const cSession = cRes.cookies.get(LIVE_SESSION_COOKIE)!.value;
  const aRes = await POST(req("POST", { action: "redeem", token: aToken }));
  assert.equal(aRes.status, 200);
  assert.equal((await aRes.json()).owner, "alexis");
  const aSession = aRes.cookies.get(LIVE_SESSION_COOKIE)!.value;
  assert.notEqual(cSession, aSession);
  const c = LIVE_SESSION_COOKIE + "=" + cSession, a = LIVE_SESSION_COOKIE + "=" + aSession;
  assert.equal((await (await GET(req("GET", undefined, c))).json()).owner, "cesar");
  assert.equal((await (await GET(req("GET", undefined, a))).json()).owner, "alexis");
  assert.equal(await sessionOwner(newToken()), null);
  console.log("PASS both roles, generic response, origin, hashed tokens, replay race, secure cookies, session identity");
  // Test dashboard permissions with synthetic private task only in disposable DB.
  const store = await readOwnerStore();
  assert.equal(store.isDemo, false);
  const privateTask = { ...seedDemoOwnerStore().tasks.find(t=>t.cesarPrivate)!, id: "qa_private_task" };
  store.tasks.push(privateTask);
  await writeOwnerStore(store);
  assert.equal((await tasks.GET(req("GET"))).status, 401);
  assert.equal((await knowledge.GET(req("GET"))).status, 401);
  assert.ok((await (await tasks.GET(req("GET", undefined, c))).json()).tasks.some((t: {id:string}) => t.id === privateTask.id));
  assert.ok(!(await (await tasks.GET(req("GET", undefined, a))).json()).tasks.some((t: {id:string}) => t.id === privateTask.id));
  assert.equal((await tasks.PATCH(req("PATCH", { taskId: privateTask.id, status: "done", evidenceNotes: "QA", owner: "cesar" }, a))).status, 403);
  const stale = await readOwnerStore();
  const latest = await readOwnerStore();
  await writeOwnerStore(latest);
  await assert.rejects(writeOwnerStore(stale), /Workspace changed/);
  assert.equal((await DELETE(req("DELETE", undefined, c, "https://evil.example"))).status, 403);
  assert.equal((await DELETE(req("DELETE", undefined, c))).status, 200);
  assert.equal(await sessionOwner(cSession), null);
  assert.equal(await sessionOwner(aSession), "alexis");
  process.env.OWNER_OS_ALEXIS_EMAIL = "different@example.test";
  assert.equal(await sessionOwner(aSession), null);
  process.env.OWNER_OS_ALEXIS_EMAIL = "alexis@example.test";
  await db.$executeRaw`UPDATE owner_os_sessions SET expires_at = now() - interval '1 second' WHERE token_hash = ${hash(aSession)}`;
  assert.equal(await sessionOwner(aSession), null);
  await POST(req("POST", { action: "request", email: "cesar@example.test" }));
  const exp = getToken(2);
  await db.$executeRaw`UPDATE owner_os_magic_links SET expires_at = now() - interval '1 second' WHERE token_hash = ${hash(exp)}`;
  assert.equal((await POST(req("POST", { action: "redeem", token: exp }))).status, 401);
  for (let n=0;n<5;n++) await POST(req("POST", { action: "request", email: "cesar@example.test" }));
  assert.equal(mail.filter(m=>m.to[0]==="cesar@example.test").length, 4);
  console.log("PASS private permission, client identity ignored, durable store conflict, logout, allowlist change, expiry, rate limit");
  const env = process.env as Record<string,string|undefined>;
  env.OWNER_OS_MAGIC_LINK_ENABLED = "0"; env.NODE_ENV = "test"; delete env.VERCEL; delete env.VERCEL_ENV;
  const demo = createOwnerSessionToken("cesar");
  assert.equal(parseOwnerSessionToken(demo), "cesar");
  env.NODE_ENV = "production";
  assert.equal(isOwnerOsDemoMode(), false);
  assert.equal(parseOwnerSessionToken(demo), null);
  env.NODE_ENV = "test"; env.VERCEL_ENV = "preview";
  assert.equal(isOwnerOsDemoMode(), false);
  console.log("PASS demo sessions rejected in production AND hosted preview");
}
main().catch(e => { console.error(e); process.exitCode=1; }).finally(async () => { globalThis.fetch=originalFetch; await ownerDb().$disconnect(); });
