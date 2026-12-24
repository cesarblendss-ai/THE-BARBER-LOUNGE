# Barber Lounge Owner OS — BUILD PLAN

**Checkpoint SHA (pre-overnight):** `cfc53caf6a29796a689fd33476057da4f5aa31f8`  
**Original baseline:** `e3cca6d9bc181de6a7ee9ba4c93fe5018df96107`  
**Working branch:** `cursor/owner-os-phased-c298` (from `cursor/owner-os-monday-c298`)  
**Target readiness:** Monday, December 28, 2026 (America/Los_Angeles)  
**Last updated:** 2026-12-24 (overnight intelligence loop)

Do not rebuild working infrastructure. Public site / booking untouched. No client CRM. No client PII. No invented Booksy APIs. Christian rent = Cesar-private. No prod deploy without approval.

---

## Phase status

| Phase | Name | Status | Gate |
|-------|------|--------|------|
| 1 | Stability | **COMPLETE** (2026-12-24) | Existing core workflows pass tests |
| 2 | Interface | **COMPLETE** (2026-12-24) | Mobile + desktop visual QA |
| 3 | Adhere Intelligence | **PARTIAL** — deterministic loop verified; live OpenAI gated | Real AI → authorized persistent action |
| 4 | Business intelligence | **IMPLEMENTED** — gate needs Dot CSV verify | Verified import calc match |
| O/N | Local intelligence loop | **VERIFIED** in demo tests | Seed→brief→approve→complete→decision |
| 5 | Agentic automation | **COMPLETE** (local durable) — prod cron blocked | Scheduled workflow persists results |
| 6 | Operational readiness | **PARTIAL** — demo dual-owner ready; auth/deploy blocked | Both owners operate independently |
| 7 | Future scalability | **COMPLETE** (docs only) | Must not delay Mon readiness |

---

## Phase 1 — Stability

### Tasks

| ID | Task | Deps | Status |
|----|------|------|--------|
| 1.1 | Evidence required on task Done | — | **done** |
| 1.2 | Atomic store writes + in-process write queue | — | **done** |
| 1.3 | Import CSRF + confirm integrity (no client-trusted rows) | — | **done** |
| 1.4 | Recurrence spawn on complete (daily/weekly/sunday) | 1.1 | **done** |
| 1.5 | Shared demo-mode helper (auth ↔ store) | — | **done** |
| 1.6 | Assignee boundary on task PATCH | — | **done** |
| 1.7 | Import samples include `products_sold` | — | **done** |
| 1.8 | Expand `test-owner-os` for 1.1–1.6 | 1.1–1.6 | **done** |

### Blockers
- Magic-link real auth → Phase 6 (documented; demo only for now)
- Durable external scheduler → Phase 5
- Twilio auto-send → future (KYC)

### Acceptance tests
```bash
OWNER_OS_USE_DEMO=1 OWNER_OS_SIGNING_SECRET=test-signing-secret npm run test:owner-os
```
Must cover: evidence gate, assignee deny, import CSRF/integrity, recurrence spawn, products_sold null≠0, existing suite green.

---

## Phase 2 — Interface

| ID | Task | Status |
|----|------|--------|
| 2.1 | Compact performance + prior-week deltas + owner focus copy | **done** |
| 2.2 | Shell: inbox badge, aria-current, role hint, mobile More | **done** |
| 2.3 | Inbox activity queue + snooze + unread styling | **done** |
| 2.4 | Settings PWA install help | **done** |
| 2.5 | Visual QA 390 / 768 / 1440 screenshots | **done** |

Gate: visual QA 390/768/1440 — passed (artifacts under `/opt/cursor/artifacts/owner-os-p2-*`).

## Phase 3 — Adhere Intelligence
Real OpenAI connectivity; one NL→DB workflow with approval. Gate: live key creates persistent approved action.

**Live spend still STOPPED** pending Cesar authorization (`OPENAI_API_KEY` / ceiling).

### Overnight local loop (2026-12-24) — verified without live model

| ID | Task | Status |
|----|------|--------|
| 3.1 | Fix Task not found vs forbidden ambiguity + regression | **done** |
| 3.2 | Knowledge seed fixture + preview/accept/reject inbox | **done** |
| 3.3 | Source register (missing master spec / attached seed recorded) | **done** |
| 3.4 | Metric policy: retention horizon gate; numerator≤denominator | **done** |
| 3.5 | Decision records + competitor public-only evidence | **done** |
| 3.6 | Deterministic `draft_owner_brief` + Today brief strip | **done** |
| 3.7 | Approval payload hash + execution receipt replay | **done** |
| 3.8 | Worker heartbeat on tick | **done** |
| 3.9 | Thin E2E test (seed→brief→propose→approve→complete→decision) ×2 idempotent | **done** |
| 3.10 | Live OpenAI / web search / budget reservations | **gated** |

Assistant remains **labeled simulated** without key — never pretends to be live.

## Phase 4 — Business intelligence

| ID | Task | Status |
|----|------|--------|
| 4.1 | Barber profile route + coaching history | **done** |
| 4.2 | Rebook vs retention clearly separated on profile | **done** |
| 4.3 | Import data dictionary (UI + docs) | **done** |
| 4.4 | Tests: immature cohort retention n/a | **done** |
| 4.5 | One human-verified Dot/Booksy staff CSV vs UI | **blocker** (Cesar/Dot) |

Null≠0; rebook ≠ retention covered by unit tests. Live Booksy API not claimed — manual/Dot CSV only.

## Phase 5 — Agentic automation

| ID | Task | Status |
|----|------|--------|
| 5.1 | Persistent `schedules[]` on store + migrate seed | **done** |
| 5.2 | Daily review / overdue scan / weekly performance jobs | **done** |
| 5.3 | Idempotency keys + duplicate prevention | **done** |
| 5.4 | Execution logs on `agentRuns` + failure on schedule | **done** |
| 5.5 | `tickDueSchedules` + `npm run owner-os:worker` | **done** |
| 5.6 | Settings UI: schedules list + tick / run-now | **done** |
| 5.7 | Tests: tick persists, second tick no-dup, weekly/overdue | **done** |
| 5.8 | Production Vercel cron / queue | **blocker** (needs deploy approval) |

Gate (local): scheduled tick executes and persists — **passed** (`test:owner-os`).  
Not claimed: hosted cron on Vercel production.

## Phase 6 — Operational readiness
Secure mobile for Cesar + Alexis; isolated demo; Mon ops. **No public deploy without approval.**

| ID | Task | Status |
|----|------|--------|
| 6.1 | Dual-owner permission smoke (Cesar vs Alexis) | **done** (tests) |
| 6.2 | Isolated demo reset (`owner-os:reset-demo`) + Monday checklist | **done** |
| 6.3 | Magic-link / real auth | **blocker** |
| 6.4 | PWA install on owner phones | needs device + HTTPS auth |
| 6.5 | Prod deploy | **blocked — explicit approval required** |

Gate: both owners operate independently — **passed in DEMO**; production gate blocked on auth + deploy approval.

## Phase 7 — Future scalability
Docs only: multi-location, corp reporting, reusable SOPs — see `docs/team-memory/owner-os-scalability.md`. **done** (no engineering that delays Mon).

---

## Parallelism rules
- Independent engineering OK in parallel **only when file sets do not overlap**.
- Single writer per file/module per turn.
- Commit per completed phase.
- Never mark simulated/disconnected as complete.
