# Owner OS — Booksy aggregate import dictionary

**Last verified:** 2026-12-24 (America/Los_Angeles)

Manual / Dot-exported **staff aggregates only**. No client PII. No live Booksy API. No password automation.

## Required columns

| Column | Meaning |
|--------|---------|
| `date` | `YYYY-MM-DD` (America/Los_Angeles day boundary for reporting) |
| `barber_id` | Roster id (`cesar`, `alexis`, `sebas`, `rami`, `sunny`, `lou`, …) |
| `source` | Provenance label e.g. `booksy_agg`, `manual` |

## Metric columns (empty / `null` / `?` → **null**, not zero)

| Column | Owner OS meaning |
|--------|------------------|
| `eligible_completed_visits` | Attended visits (exclude cancel / no-show) |
| `rebooking_offers` | Offers made |
| `confirmed_immediate_next_visits` | **Clients rebooked** (confirmed next before leaving) |
| `products_sold` | Retail / product units |
| `content_posted` / `videos_made` | Videos made |
| `new_clients` / `returning_clients` | Counts when known |
| `cancellations` / `no_shows` | Separate from completed |
| `first_time_eligible_cohort` | Matured first-timers in window |
| `first_time_returned_in_window` | Returned within window |
| `return_window_days` | e.g. `30` |

## Formulas

- **Rebook %** = confirmed_immediate_next_visits / eligible_completed_visits  
- **Offer %** = rebooking_offers / eligible_completed_visits  
- **Retention %** = first_time_returned_in_window / first_time_eligible_cohort (requires window)  

**Rebook ≠ retention.** Immature cohort → retention `n/a`, never “0% retention.”

## Idempotency

Unique key: `date|barber_id|source`. Re-import of same key is a duplicate skip.
