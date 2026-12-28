# Owner OS email authentication — approval handoff (2026-12-28)

Source: `cesarblendss-ai/THE-BARBER-LOUNGE`, branch `cursor/owner-os-phased-c298`,
commit `4b66761b6237d91b1f3af1bf33852895d47b099e` (PR #41).
The tested patch is staged for review on a separate GitHub branch. Automatic Vercel
deployments for that branch are disabled pending environment isolation and approval.
No production deploy, owner grants, provider mail, or production database changes were performed.

## Changes
- Allowlisted, distinct Cesar/Alexis email identities, resolved server-side; no live role picker.
- Resend send-only API; exact HTTPS origin. 256-bit tokens hashed at rest, 15-minute
  single-use expiry, transactional redemption. Explicit confirmation (no GET redemption).
- Opaque database-backed sessions, 12-hour default / bounded 1–24 hours, secure
  host-only HttpOnly cookie, server-side revocation, identity change invalidates old tokens.
- Exact-origin mutation checks, protected owner routes (including Knowledge), private
  no-store response headers, existing per-role authorization enforced server-side.
- Dedicated PostgreSQL JSON workspace storage with optimistic revision checks;
  no live file-system fallback on Vercel and no writes to the booking database.
- Demo restricted to local development/test only; disabled on all hosted previews.
- Existing public booking pages, API endpoints and Prisma booking schema unchanged.

## Required before deployment (approval gates)
1. Apply the patch to a new branch derived from the exact source commit. Review it;
   do not merge to main or modify live booking routes.
2. Provision a **separate** PostgreSQL database and limited app DB role, not the
   booking database. Execute `scripts/owner-os-auth-schema.sql` with a migration
   role, grant the app role DML on the four Owner OS tables only. Never run on booking DB.
   If an existing live file store exists, securely back it up and migrate it via
   `scripts/import-owner-os-live-store.ts <approved-backup.json> --apply` BEFORE
   first sign-in. It refuses demo and overwrites. The archive contained no verified
   live data; do not assume empty is correct. If confirmed there is no prior live
   store, first access creates the existing built-in task templates with unpopulated
   metrics, not demo metrics.
3. Confirm exact privately authorized email addresses with Cesar. Configure Resend
   verified sender/domain with a sending-only API key; disable click tracking for
   these sign-in links. Store credentials in the isolated Vercel project/environment,
   NOT in the repo, chat or public env. Set all the OWNER_OS variables in .env.example.
   Use a canonical HTTPS origin; use the same origin for link redemption and API.
4. **Build safety:** existing repo build executes Prisma db push --accept-data-loss if
   any booking DB environment variable is set. Preview builds now skip that database push; as defense in depth, for isolated preview
   override Build Command to `npx prisma generate && npx next build` and ensure booking DB and
   all live messaging/payment credentials are unset. Do not enable demo mode.
   Do not change the production project's build pipeline in this work.
5. Deploy to isolated preview after approval/connector access and confirm real email
   delivery with consent from each owner. Open the real email on iPhone; test link
   confirmation, separate owner sessions, unauthorized page/API denial, private task
   visibility, reload persistence, logout, replay, expiry, and mobile navigation.
   Check iOS Safari and installed PWA behavior separately. Record real HTTPS URL.
6. Approve production release only after the above tests and verified live
   workspace migration/backup. No production auth/demo flag changes without approval.

## Security / operational caveats
Generic email request responses and per-identity request caps are implemented.
Delivery latency can still vary; use edge-level rate limiting and monitoring on
the auth endpoint before public launch, and consider asynchronous delivery.
Resend account setup, actual inbox delivery, live device tests and preview deployment
are not verified by offline integration tests. Existing scheduling/worker and
external-service blockers remain unchanged. Approve no external actions here.
