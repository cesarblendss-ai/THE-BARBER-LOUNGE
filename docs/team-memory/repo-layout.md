# Repo Layout — Key Paths

**Last verified:** 2026-12-24 (Owner OS `/owner` private ops + book-first `/` → `/book`)

Quick map for agents navigating the codebase. Architecture rationale: `docs/org-conventions/tech-stack-decisions.md`.

---

## Top level

```
the-barber-lounge/
├── src/                    # Next.js app (pages, components, lib, API routes)
├── public/                 # Static assets (gallery, logo, hero video)
├── data/                   # appointments.json, estimates.json (local persistence)
├── prisma/                 # Analytics schema
├── tools/seo-agent/        # Monthly SEO content factory (Python)
├── docs/
│   ├── org-conventions/    # Read-only reference
│   └── team-memory/        # Working state (this folder)
├── scripts/                # test-sms.ts, booking fallback tests
├── AGENTS.md               # Agent entry point
└── .env.local              # Secrets (gitignored)
```

---

## `src/` — application

### Pages (`src/app/`)

| Route | File | Notes |
|-------|------|-------|
| `/` | `src/app/page.tsx` | **308 → `/book`** (book-first) |
| `/about` | `src/app/about/page.tsx` | |
| `/services` | `src/app/services/page.tsx` | |
| `/faq` | `src/app/faq/page.tsx` | |
| `/testimonials` | `src/app/testimonials/page.tsx` | |
| `/contact` | `src/app/contact/page.tsx` | |
| `/join-our-team` | `src/app/join-our-team/page.tsx` | Hiring page for Google sitelinks / Ads |
| `/gallery` | `src/app/gallery/page.tsx` | |
| `/book` | `src/app/book/page.tsx` | Tim Cho 4-step booking UI — **primary landing** |
| `/admin/calendar-sync` | `src/app/admin/calendar-sync/page.tsx` | Force refresh + Booksy live status + busy backup |
| `/blog` | `src/app/blog/page.tsx` | |
| `/blog/[slug]` | `src/app/blog/[slug]/page.tsx` | |
| `/admin/edit` | `src/app/admin/edit/page.tsx` | Inline CMS |
| `/admin/hero` | `src/app/admin/hero/page.tsx` | Hero video upload |
| `/admin/gallery` | `src/app/admin/gallery/page.tsx` | Gallery bulk upload |
| `/admin/estimates` | `src/app/admin/estimates/page.tsx` | Create estimates + open/sign/paid tracker (`ADMIN_UPLOAD_KEY`) |
| `/e/[token]` | `src/app/e/[token]/page.tsx` | Public estimate review, e-sign, deposit Checkout |
| `/admin/appointments` | `src/app/admin/appointments/page.tsx` | Booking requests |
| `/admin/analytics` | `src/app/admin/analytics/page.tsx` | Postgres dashboard |
| `/admin/notifications` | `src/app/admin/notifications/page.tsx` | ntfy setup |
| `/admin/sms-setup` | `src/app/admin/sms-setup/page.tsx` | Twilio status UI |
| `/owner` | `src/app/owner/page.tsx` | Private Owner OS Today (Cesar/Alexis) |
| `/owner/login` | `src/app/owner/login/page.tsx` | Owner key sign-in |
| `/owner/performance` | `src/app/owner/performance/page.tsx` | Weekly barber scorecard |
| `/owner/import` | `src/app/owner/import/page.tsx` | Aggregate CSV import |
| `/owner/pipelines` | `src/app/owner/pipelines/page.tsx` | Content + recruiting pipelines |

### API routes (`src/app/api/`)

| Route | File | Purpose |
|-------|------|---------|
| `/api/lead` | `lead/route.ts` | Public lead/opt-in capture; admin GET list |
| `/api/appointment-request` | `appointment-request/route.ts` | Create booking + notify |
| `/api/availability` | `availability/route.ts` | Slot availability + `lastSyncedAt` |
| `/api/cron/sync-booksy` | `cron/sync-booksy/route.ts` | Live Booksy open-slot sync (Vercel cron 5 min) |
| `/api/cron/refresh-availability` | `cron/refresh-availability/route.ts` | Alias of sync-booksy |
| `/api/appointments` | `appointments/route.ts` | Admin CRUD |
| `/api/appointments/[code]/calendar` | `appointments/[code]/calendar/route.ts` | ICS download |
| `/api/booking-chat` | `booking-chat/route.ts` | AI chat turns |
| `/api/analytics` | `analytics/route.ts` | Event ingestion |
| `/api/analytics/summary` | `analytics/summary/route.ts` | Dashboard data |
| `/api/site-content` | `site-content/route.ts` | Edit mode saves |
| `/api/admin/edit-auth` | `admin/edit-auth/route.ts` | Admin cookie auth |
| `/api/owner/auth` | `owner/auth/route.ts` | Cesar/Alexis Owner OS session |
| `/api/owner/tasks` | `owner/tasks/route.ts` | Today + task status updates |
| `/api/owner/performance` | `owner/performance/route.ts` | Weekly aggregates |
| `/api/owner/import` | `owner/import/route.ts` | CSV preview/confirm |
| `/api/owner/pipelines` | `owner/pipelines/route.ts` | Content + recruit stages |
| `/api/upload-gallery` | `upload-gallery/route.ts` | Gallery uploads |
| `/api/upload-hero-video` | `upload-hero-video/route.ts` | Hero video upload |
| `/api/classify-gallery` | `classify-gallery/route.ts` | AI gallery sort |
| `/api/sms-test` | `sms-test/route.ts` | Dev SMS test |
| `/api/sms-setup-status` | `sms-setup-status/route.ts` | Twilio status poll |
| `/api/estimates` | `estimates/route.ts` | Admin create + list estimates |
| `/api/estimates/[token]` | `estimates/[token]/route.ts` | Public estimate payload |
| `/api/estimates/[token]/sign` | `estimates/[token]/sign/route.ts` | Typed-name e-sign |
| `/api/estimates/[token]/checkout` | `estimates/[token]/checkout/route.ts` | Stripe Checkout session |
| `/api/stripe/webhook` | `stripe/webhook/route.ts` | Mark deposit paid (idempotent) |

### Core lib (`src/lib/`)

| Path | Purpose |
|------|---------|
| `content.ts` | **Site copy source of truth** — hours, team, services, schema data |
| `constants.ts` | `SITE_URL`, geo, logo paths |
| `get-site-content.ts` | Merged static + edit overrides |
| `blog-posts.ts` | Blog post data |
| `seo.ts` | Metadata + JSON-LD helpers |
| `booking-config.ts` | This shop's booking agent config |
| `appointments-store.ts` | Availability engine + JSON persistence |
| `availability-sync.ts` | Calendar refresh agent snapshot + lastSyncedAt |
| `estimates.ts` / `estimates-db.ts` | Estimate tracker store (JSON + Postgres) |
| `stripe.ts` | Stripe SDK helper (secret key names only) |
| `wizard-helpers.ts` | Booking wizard service chips |
| `sms-receipt.ts` | Twilio SMS templates |
| `notifications.ts` | ntfy owner push |
| `booking-agent/` | Portable booking module (reuse on other sites) |

### Key components (`src/components/`)

| Component | Purpose |
|-----------|---------|
| `book/TimBookWizard.tsx` | Tim Cho `/book` 4-step funnel |
| `LeadCaptureModal.tsx` | Opt-in / callback lead capture (Book continues to `/book`) |
| `StickyBookButton.tsx` | Mobile Call + Book sticky bar → `/book` |
| `BookingChatbot.tsx` | Tap-to-book FAB wizard |
| `BookingReceipt.tsx` | Post-booking receipt |
| `EditModeRoot.tsx` | Inline edit wrapper |
| `Header.tsx`, `Footer.tsx` | Layout |
| `ConditionalSiteChrome.tsx` | Hides Halloween/FAB/sticky on `/book` |
| `GalleryUpload.tsx`, `GalleryBulkUpload.tsx` | Admin gallery |
| `HeroVideoUpload.tsx` | Admin hero |
| `AdminAppointments.tsx` | Appointment list |
| `AdminEstimates.tsx` | Create estimate + tracker |
| `EstimatePublicView.tsx` | Public sign + Pay deposit |

---

## `tools/seo-agent/`

| Path | Purpose |
|------|---------|
| `seo_agent.py` | Main agent script |
| `clients/the_barber_lounge.json` | Client profile |
| `output/` | Generated deliverables (gitignored) |
| `AGENCY_PLAYBOOK.md` | Full agency SOP |
| `PUBLISHING_CHECKLIST.md` | VA publish steps |
| `README.md` | Run instructions |

Latest good output: `tools/seo-agent/output/the_barber_lounge_2026_08_08_v2/`

---

## Data + config

| Path | Purpose |
|------|---------|
| `data/appointments.json` | Appointments + blocked slots |
| `data/estimates.json` | Estimate tracker fallback when Postgres is unset |
| `prisma/schema.prisma` | Analytics + appointments + retail + estimates |
| `.env.example` | Documented env var names |
| `tailwind.config.ts` | Brand colors (see `style-guide.md`) |

---

## Docs

| Path | Access | Purpose |
|------|--------|---------|
| `docs/org-conventions/` | Read-only | Style, security, architecture, business facts |
| `docs/team-memory/` | Read-write | Deploy, blockers, flaky tests |
| `docs/knowledge/` | Legacy redirects | Old entry point → new structure |
