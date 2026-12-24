# Owner OS — Monday readiness checklist

**Last verified:** 2026-12-24 (America/Los_Angeles)  
**Target:** Monday, December 28, 2026  
**Plan:** [`BUILD_PLAN.md`](../../BUILD_PLAN.md)

## What both owners can do in DEMO today

| Workflow | Cesar | Alexis | Notes |
|----------|-------|--------|-------|
| Demo login role picker | ✓ | ✓ | Isolated `data/owner-os/demo/` |
| Today tasks + evidence Done | ✓ | ✓ | Assignee + cesarPrivate enforced |
| Performance + barber profiles | ✓ | ✓ | Rebook ≠ retention; null ≠ 0 |
| Import aggregate CSV | ✓ | ✓ | CSRF + server-side confirm |
| Assistant (simulated) | ✓ | ✓ | Propose → approve; no live spend |
| Inbox / schedules tick | ✓ | ✓ | Local durable only |
| Cesar-private finance / rent | ✓ | hidden | Christian rent never shared |
| PWA Add to Home Screen | docs | docs | Needs HTTPS device when auth ready |
| Magic-link real auth | blocked | blocked | Channel choice pending |
| Production deploy | blocked | blocked | Explicit Cesar approval required |

## Demo reset (synthetic workspace)

```bash
OWNER_OS_USE_DEMO=1 OWNER_OS_SIGNING_SECRET=<local-secret> npm run owner-os:reset-demo
OWNER_OS_USE_DEMO=1 OWNER_OS_SIGNING_SECRET=<local-secret> npm run test:owner-os
OWNER_OS_USE_DEMO=1 OWNER_OS_SIGNING_SECRET=<local-secret> npm run owner-os:worker
```

Never point demo reset at live `data/owner-os/store.json`.

## Still requires Cesar authorization

1. OpenAI spend (`OPENAI_API_KEY`) — Phase 3 gate  
2. One Dot/Booksy staff aggregate CSV verify — Phase 4 gate  
3. Magic-link channel (email/SMS) — Phase 6 auth  
4. Hosted cron on Vercel — Phase 5 prod  
5. Any public production deploy  

## Monday ops rehearsal (local)

1. Reset demo → login as Alexis → clear overdue with evidence  
2. Login as Cesar → confirm private finance task visible only to Cesar  
3. Tick schedules → confirm Inbox notifications  
4. Import sample CSV → Performance updates  
5. Assistant: “Assign Alexis …” → approve proposal → task appears  
