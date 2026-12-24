# Owner OS — Recruit research prompt (Cursor / ChatGPT)

**Last verified:** 2026-12-24 (America/Los_Angeles)

## What this is

Cesar’s time-saver for recruitment. The Owner OS does **not** auto-text barbers yet (Twilio Trust Hub KYC + explicit approval). What it *does* do:

1. You copy the research prompt from `/owner/pipelines` → Recruitment  
2. Paste into **Cursor agent** or **ChatGPT**  
3. Paste the CSV back into Owner OS → prospects + outreach drafts  
4. You copy each draft and send (IG / Booksy / SMS)

Source of truth for the prompt string: `src/lib/owner-os/recruit-research.ts` (`RECRUIT_RESEARCH_PROMPT`).

## One-shot Cursor message

```
Read docs/team-memory/owner-os-recruit-research-prompt.md and the prompt in src/lib/owner-os/recruit-research.ts.
Run one research pass for The Barber Lounge (Antioch / East Bay): garage/mobile Booksy-style barbers ~$40–$50 first, then shop barbers.
Return ONLY the CSV with header name,price_band,work_setting,public_handle,area,notes,source_url — 15–25 rows.
No invented phone numbers. No protected-attribute ranking. Public profiles only.
```

## Auto-send status

| Step | Status |
|------|--------|
| Research via Cursor/ChatGPT | Ready |
| CSV import + drafts in Owner OS | Ready |
| Cesar sends manually | Ready |
| Auto SMS/IG send | **Blocked** — Twilio KYC + Cesar approval |

Do not enable outbound messaging without written approval and a working provider path.
