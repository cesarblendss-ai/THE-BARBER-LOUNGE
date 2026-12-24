# Owner OS — future scalability (Phase 7)

**Last verified:** 2026-12-24 (America/Los_Angeles)  
**Constraint:** Documentation only. Must not delay Monday, December 28, 2026 operational readiness.

## Goals (future)

- Multi-location access for Barber Lounge and related shops  
- Corporate / roll-up reporting across locations  
- Location-level permissions (owner, GM, chair lead)  
- Reusable operating procedures (playbooks) per location  

## Proposed architecture (not implemented)

```
Identity ──► Location membership ──► Role ──► Data scope
   │                │                  │
 Cesar/Alexis    Antioch (now)      owner / gm / lead
                 Future shops       read / propose / approve
```

| Concern | Current (single shop) | Future |
|---------|----------------------|--------|
| Store | One JSON store (demo/live) | Per-location store or Postgres tenant key |
| Auth | Demo cookie / future magic-link | Magic-link + location claims in session |
| Tasks | `assignee` Cesar/Alexis | `locationId` + role-scoped assignees |
| Metrics | Barber IDs in one roster | Roster scoped by `locationId` |
| Playbook | `visibility: shared \| cesar` | `visibility` + `locationIds[]` |
| Reporting | Shop Performance board | Corp roll-up with null≠0 preserved |
| Agents | Shared schedules | Per-location schedules + corp digest |

## Permission sketch

- **Location owner:** full approve + finance for that location  
- **GM / ops lead:** shared ops tasks; no Cesar-private / rent  
- **Corp reporter:** aggregate metrics only; no PII; no Christian rent  
- **Cross-location:** explicit membership — never implicit “all shops”

## Reusable SOPs

Keep approved playbook entries versioned (`version`, `approvedBy`, `approvedAt`).  
Clone templates into a new location; do not auto-merge finance/rent notes.

## Explicit non-goals until Mon readiness

- No multi-tenant schema rewrite this week  
- No client CRM / customer PII store  
- No invented Booksy APIs  
- No production deploy without approval  

## When to start engineering

Only after Monday dual-owner ops are stable with real auth + approved spend + verified Dot import.
