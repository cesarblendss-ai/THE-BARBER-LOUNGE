# Owner OS — private Cesar / Alexis ops

**Last verified:** 2026-12-24 (America/Los_Angeles)

Private owner operating system for Monday Dec 28 launch. **Not** the public site, booking, or Mud Worx.

## Status

| Item | State |
|------|--------|
| Code branch | `cursor/owner-os-monday-c298` |
| Production deploy | **Not deployed** — local / preview only until Cesar approves |
| Data store | JSON under `data/owner-os/` (demo vs live). No production DB mutations |
| Auth | `OWNER_CESAR_KEY` + `OWNER_ALEXIS_KEY` + optional `OWNER_OS_SIGNING_SECRET` |
| Demo mode | `OWNER_OS_USE_DEMO=1` → `data/owner-os/demo/store.json` with `[DEMO]` labels |

## Local preview (phones + desktop)

1. Copy env names into `.env.local` (never commit values):

```bash
OWNER_CESAR_KEY=<cesar-only-secret>
OWNER_ALEXIS_KEY=<alexis-only-secret>
OWNER_OS_SIGNING_SECRET=<random-long-string>
OWNER_OS_USE_DEMO=1
```

2. From repo root:

```bash
npm run dev
```

3. Open **http://localhost:3000/owner/login** on the same Wi‑Fi (or tunnel with a private ngrok/Cloudflare tunnel — do not put Owner OS on a public indexable URL without auth keys set).

4. Sign in as Cesar or Alexis with the matching key. Routes:
   - `/owner` — Today / overdue / week / next due
   - `/owner/performance` — weekly scorecard (null ≠ 0)
   - `/owner/import` — CSV preview → confirm
   - `/owner/pipelines` — content + recruiting (no auto-messages)

5. Mobile: use Chrome/Safari at **390px** width; sign out when done. Cookie is httpOnly.

## Booksy aggregates

- **Do not** store Booksy Biz passwords or invent an API login.
- Dot (or owners) can paste **aggregate** exports once column semantics are verified.
- Sample template: `scripts/fixtures/owner-os-metrics-sample.csv`
- Import UI: paste CSV → Preview → review duplicates/errors → Confirm
- Idempotency: `date + barber_id + source` (or stable metric id)
- Unknown metrics = empty/`null`/`?` in CSV → stored as `null`, never coerced to `0`
- No client names, phones, or emails in this dashboard

### Metric formulas

| Metric | Formula |
|--------|---------|
| Rebook % | confirmed immediate next visits / eligible completed visits |
| Offer % | rebooking offers / eligible completed visits |
| Actual retention (pilot) | first-time cohort returned within 30 days / matured cohort only |
| Completed | excludes cancellations and no-shows |

## Role split

- **Alexis:** ops, retention coaching, floor, opener/backup, barber check-ins
- **Cesar:** growth, content, Google photos, funnels, recruiting, towels/laundry, dashboard upkeep
- **Shared:** Sunday review, approvals, verified finance aggregates, Mon/Tue executive time
- **Cesar-private tasks** (`cesarPrivate`) never appear on Alexis screens (e.g. personal rent follow-ups)

## Tests

```bash
OWNER_CESAR_KEY=test-cesar OWNER_ALEXIS_KEY=test-alexis OWNER_OS_USE_DEMO=1 npm run test:owner-os
```

## Next human steps (Dec 28)

1. Set real owner keys in local `.env.local` (and later Vercel **Preview** only if approved)
2. Walk Alexis through login + Today checklist on phone
3. Confirm roster with both owners (Cesar, Alexis, Sebas, Rami, Sunny, Lou)
4. Ask Dot for one verified aggregate export; import via `/owner/import`
5. Do **not** mark unfinished coaching/finance work complete
6. No production deploy / paid subs / outbound customer messages without Cesar approval
