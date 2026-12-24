# Owner OS — agentic private ops (Cesar / Alexis)

**Last verified:** 2026-12-24 (America/Los_Angeles)  
**Phased plan:** [`BUILD_PLAN.md`](../../BUILD_PLAN.md) — Phases 1–2 + 5 complete; **overnight local intelligence loop verified** (knowledge inbox, brief, contracts); Phase 3 live OpenAI still spend-gated; 4 needs Dot verify; 6 DEMO dual-owner ready (auth/deploy blocked); 7 docs done.

Private mobile-first Owner OS. Mud Worx interaction patterns (not a visual clone of another vendor). Not a second CRM.

## Checkpoint

| Item | Value |
|------|--------|
| Phased branch / PR | `cursor/owner-os-phased-c298` · [#41](https://github.com/cesarblendss-ai/THE-BARBER-LOUNGE/pull/41) |
| Stack base | `cursor/owner-os-monday-c298` · [#40](https://github.com/cesarblendss-ai/THE-BARBER-LOUNGE/pull/40) |
| Pre-Mud UI | `f7ef745` |
| Pre-agentic | `ac8226a` |
| Production deploy | **Blocked** (explicit approval + magic-link auth + hosted cron) |
| Store note | Assistant turn re-reads after tools so `propose_*` writes are not clobbered |

## Module status

| Module | Status |
|--------|--------|
| Shell + demo login | Implemented & verified |
| Today (Priority + top 3; rest collapsed) | Implemented & verified |
| Performance + barber profiles | Implemented & verified |
| Pipelines Reels + Recruitment prospects | Implemented & verified |
| Recruit research prompt → CSV import → drafts | Implemented — **no auto-send** (Twilio KYC) |
| Import + dictionary | Implemented & verified — live Dot CSV match still human gate |
| AI assistant + typed tools | Implemented — **simulated** without `OPENAI_API_KEY`; live path wired |
| Approvals (propose → approve → execute) | Implemented & verified |
| Inbox | Implemented |
| Settings + schedules UI | Implemented |
| Local durable schedules (`tick` / worker) | Implemented & verified — daily / overdue / weekly |
| Hosted Vercel cron/queue | **Blocker** — not claimed live |
| Magic-link real auth | **Blocker** |
| Booksy live connector | Planned / Dot manual CSV only |
| External messaging / publish | Not in this sprint |

## Local preview

```bash
OWNER_OS_USE_DEMO=1
OWNER_OS_SIGNING_SECRET=<random>
# optional when Cesar approves spend:
# OPENAI_API_KEY=…
# OWNER_OS_OPENAI_MODEL=gpt-4o-mini

npm run dev
# http://localhost:3001/owner/login
npm run test:owner-os
npm run owner-os:worker   # one-shot schedule tick (demo store)
npm run owner-os:reset-demo
```

Monday checklist: [`owner-os-monday-readiness.md`](./owner-os-monday-readiness.md) · Scalability (docs): [`owner-os-scalability.md`](./owner-os-scalability.md)

Routes: `/owner` · `/performance` · `/assistant` · `/pipelines` · `/inbox` · `/import` · `/settings`

## Auth

- **Demo:** role picker → Open workspace (no password), isolated store
- **Real:** blocked until passwordless single-use links
- Old owner keys rejected · CSRF same-origin on mutations · Cesar-private never to Alexis/AI shared tools

## Schedules (Phase 5)

Persisted on `store.schedules`. Tick via Settings → **Tick due schedules** or `npm run owner-os:worker`.  
Idempotency keys prevent same-day duplicate succeeded runs. Failures recorded on `agentRuns` + `schedule.lastError`.  
**Not** a browser `setInterval`. Production cron remains approval-gated.

## AI tools (server-validated)

READ: today/overdue tasks, performance, latest import, pipeline, playbook  
DRAFT: propose_task, propose_coaching_plan (approval required)  
WRITE after approve only: create task, save coaching note  

Never: Booksy mutations, outbound messages, purchases, unrestricted SQL.

## Human next steps

1. Rehearse DEMO locally through Dec 28 if needed  
2. Approve OpenAI spend + set server `OPENAI_API_KEY` for live assistant  
3. Choose magic-link channel (email/SMS) before prod  
4. Dot: one verified staff aggregate export → Import  
5. After auth + approval: Alexis Add to Home Screen  
6. Explicit approval before any public production deploy  
