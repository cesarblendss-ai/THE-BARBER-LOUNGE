# Deploy Status

**Last verified:** 2026-12-23  
**Status:** **LIVE** — no-double-booking harden on create (PR #38).  
**Production host:** https://thebarberloungeca.com  
**Branch / PR:** `main` ← merged [`#38`](https://github.com/cesarblendss-ai/THE-BARBER-LOUNGE/pull/38) (`cursor/no-double-booking-c298`)  
**Vercel project:** `cesarblendss-7234s-projects/the-barber-lounge`

---

## What shipped (2026-12-23)

| Item | Live? |
|------|-------|
| Live Booksy re-check before accepting a book (fail closed) | ✅ merging / deploying |
| Postgres unique chair claim on create | ✅ |
| Standing rule doc `no-double-booking.md` | ✅ |


## Share these URLs

**Primary custom domain:** https://thebarberloungeca.com → redirects to **/book**  
**Book online (canonical):** https://thebarberloungeca.com/book  
**Barbers:** https://thebarberloungeca.com/about  

---

## Notes

- Cesar confirms appointments off-site; website stops at the receipt.
- Do not reintroduce customer `window.open` Booksy handoff without an explicit ask.
- Full roster notes: `docs/team-memory/barber-roster.md`
