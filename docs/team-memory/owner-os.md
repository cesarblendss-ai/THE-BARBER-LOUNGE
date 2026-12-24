# Owner OS — private Cesar / Alexis ops

**Last verified:** 2026-12-24 (America/Los_Angeles)

Private owner operating system for Monday Dec 28. **Not** the public site, booking, or a Mud Worx rebuild — UI patterns adapted from Mud Worx CRM (`9465096`).

## Status

| Item | State |
|------|--------|
| Branch / PR | `cursor/owner-os-monday-c298` · [#40](https://github.com/cesarblendss-ai/THE-BARBER-LOUNGE/pull/40) |
| Checkpoint before Mud UI refactor | `f7ef745` |
| Production deploy | **Blocked** — no magic-link / verified email-SMS channel yet |
| Demo mode | `OWNER_OS_USE_DEMO=1` outside production → role picker, no password |
| Data | JSON under `data/owner-os/` (gitignored). Demo isolated |

## Auth

| Mode | How |
|------|-----|
| **Local DEMO** | Centered card → Cesar or Alexis → **Open workspace**. No password. DEMO badge. 12h httpOnly cookie. |
| **Real owners** | **Not ready.** Need expiring single-use links (or verified equivalent). Old `OWNER_CESAR_KEY` / `OWNER_ALEXIS_KEY` fields are **rejected**. |

Do **not** have Alexis Add to Home Screen until real auth is connected and deploy is approved.

## Local preview

```bash
# .env.local
OWNER_OS_USE_DEMO=1
OWNER_OS_SIGNING_SECRET=<random>
# optional: OWNER_OS_SESSION_HOURS=12

npm run dev
# open http://localhost:3000/owner/login  (or :3001 if that port is in use)
```

Routes: `/owner` · `/owner/performance` · `/owner/pipelines` · `/owner/import`

## Mud Worx UI patterns used

- Background `#f4f1fb`, accent `#6d4dff`, white cards ~28px radius
- Desktop 240px left rail · mobile header + bottom tabs + More
- Purple priority card on Today · list cards not tables

## Booksy CSV

Template: `scripts/fixtures/owner-os-metrics-sample.csv`  
Import: file/paste → preview → duplicates → confirm. Null ≠ 0.

## Tests

```bash
OWNER_OS_USE_DEMO=1 OWNER_OS_SIGNING_SECRET=test npm run test:owner-os
```

## Next human steps

1. Keep rehearsal on local DEMO only through Dec 28 if needed
2. Choose email or SMS channel for Cesar/Alexis magic links before any prod deploy
3. Confirm roster with both owners
4. Dot verifies one aggregate export semantics
5. After auth + approve: Alexis → `/owner` → Share → Add to Home Screen (manifest standalone; SW does not cache `/owner` or `/api/owner`)
