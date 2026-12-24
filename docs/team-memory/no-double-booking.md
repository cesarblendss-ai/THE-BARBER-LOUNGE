# Standing rule: NO DOUBLE BOOKINGS

**Last verified:** 2026-12-23  
**Owner:** Cesar — absolute, non-negotiable for The Barber Lounge (and any shop calendar work, including Metalworks severity).

## Contract

Before any appointment is **created or moved**, scheduling MUST be checked for conflicts. A double booking must never be accepted. If the live calendar cannot be verified, **fail closed** (refuse the book) — do not guess.

## Enforcement in this repo

| Layer | Behavior |
|-------|----------|
| UI availability | Booksy live `time_slots` + website appointments / busy blocks |
| Create (`createAppointmentRequest`) | (1) local `isSlotTaken` (2) **live Booksy re-check** for exact date/time/barber (3) local re-read (4) Postgres unique chair claim via `BlockedSlot` when DB configured |
| API | `409` slot taken · `503` calendar unavailable / storage |

Key files: `src/lib/booking-conflict.ts`, `src/lib/appointments-store.ts`, `src/lib/appointments-db.ts`.

## Ops note

Website booking still ends at on-site receipt; Cesar confirms the chair on Booksy. The live Booksy check at create time is what stops the website from accepting a time Booksy already filled.
