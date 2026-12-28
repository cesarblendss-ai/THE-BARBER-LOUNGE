import { authConfig, emailKey, hash, newToken, validToken } from "@/lib/owner-os/auth-config";
import { ownerDb } from "@/lib/owner-os/database";
import type { OwnerId } from "@/lib/owner-os/types";

type Principal = { owner_id: OwnerId; email_hash: string };
export const LINK_TTL_SECONDS = 15 * 60;
export function sessionMaxAgeSeconds(): number {
  const hours = Number(process.env.OWNER_OS_SESSION_HOURS ?? "12");
  return Number.isFinite(hours) && hours >= 1 && hours <= 24 ? Math.floor(hours * 3600) : 43200;
}

async function allowed(bucket: string, cap: number): Promise<boolean> {
  const window = Math.floor(Date.now() / (15 * 60 * 1000));
  const rows = await ownerDb().$queryRaw<{ attempts: number }[]>`
    INSERT INTO owner_os_auth_limits (bucket, window_start, attempts)
    VALUES (${bucket}, ${window}, 1)
    ON CONFLICT (bucket) DO UPDATE SET
      window_start = EXCLUDED.window_start,
      attempts = CASE WHEN owner_os_auth_limits.window_start < EXCLUDED.window_start THEN 1 ELSE owner_os_auth_limits.attempts + 1 END
    WHERE owner_os_auth_limits.window_start < EXCLUDED.window_start
       OR (owner_os_auth_limits.window_start = EXCLUDED.window_start AND owner_os_auth_limits.attempts < ${cap})
    RETURNING attempts`;
  return rows.length === 1;
}

export async function requestMagicLink(email: string): Promise<void> {
  const config = authConfig();
  if (!config) throw new Error("Owner authentication unavailable");
  const normalized = emailKey(email);
  const owner = (Object.keys(config.emails) as OwnerId[]).find((id) => config.emails[id] === normalized);
  if (!owner) return;
  if (!await allowed("request:" + owner, 4)) return;
  const token = newToken();
  const digest = hash(token);
  const db = ownerDb();
  await db.$executeRaw`DELETE FROM owner_os_magic_links WHERE expires_at <= now()`;
  await db.$executeRaw`DELETE FROM owner_os_sessions WHERE expires_at <= now()`;
  await db.$executeRaw`INSERT INTO owner_os_magic_links (token_hash, owner_id, email_hash, expires_at)
    VALUES (${digest}, ${owner}, ${hash(normalized)}, now() + ${LINK_TTL_SECONDS} * interval '1 second')`;
  const link = `${config.origin}/owner/login#token=${token}`;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: config.from, to: [normalized],
        subject: "Sign in to The Barber Lounge Owner OS",
        text: `Open this link and confirm sign-in. It expires in 15 minutes and can only be used once. If you did not request it, ignore this message.\n\n${link}`,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error("Delivery failed");
  } catch {
    await db.$executeRaw`DELETE FROM owner_os_magic_links WHERE token_hash = ${digest}`;
    throw new Error("Owner email delivery failed");
  }
}

export async function redeemMagicLink(token: unknown): Promise<{ owner: OwnerId; token: string } | null> {
  const config = authConfig();
  if (!config || !validToken(token)) return null;
  const session = newToken();
  return ownerDb().$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Principal[]>`
      UPDATE owner_os_magic_links SET used_at = now()
      WHERE token_hash = ${hash(token)} AND used_at IS NULL AND expires_at > now()
      RETURNING owner_id, email_hash`;
    const row = rows[0];
    if (!row || !config.emails[row.owner_id] || hash(config.emails[row.owner_id]) !== row.email_hash) return null;
    await tx.$executeRaw`INSERT INTO owner_os_sessions (token_hash, owner_id, email_hash, expires_at)
      VALUES (${hash(session)}, ${row.owner_id}, ${row.email_hash}, now() + ${sessionMaxAgeSeconds()} * interval '1 second')`;
    return { owner: row.owner_id, token: session };
  });
}

export async function sessionOwner(token: unknown): Promise<OwnerId | null> {
  const config = authConfig();
  if (!config || !validToken(token)) return null;
  const rows = await ownerDb().$queryRaw<Principal[]>`
    SELECT owner_id, email_hash FROM owner_os_sessions
    WHERE token_hash = ${hash(token)} AND expires_at > now()`;
  const row = rows[0];
  return row && config.emails[row.owner_id] && hash(config.emails[row.owner_id]) === row.email_hash ? row.owner_id : null;
}

export async function revokeSession(token: unknown): Promise<void> {
  if (validToken(token)) await ownerDb().$executeRaw`DELETE FROM owner_os_sessions WHERE token_hash = ${hash(token)}`;
}
