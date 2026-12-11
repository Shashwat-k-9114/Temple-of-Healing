# Temple of Healing — ecosystem transformation

This document records what the `transformation` branch changes, what has been verified, what is
demonstration-only, and what is blocked on external credentials or human review. It is meant to
be read alongside `README.md`, which still describes the original reference library, content
pipeline and recommendation engine (all preserved).

- Original implementation: tag `pre-transformation-checkpoint` (commit `cb74454`) and branch `main`, both untouched.
- Work: branch `transformation`. Diff against the checkpoint: 254 files, +21,360 / −810 lines.
- Data model: 85 Prisma models (from 25). Two additive migrations; neither contains a `DROP`.
  All 67 techniques and their 22/10/35 category split are preserved.

---

## 1. What was there before

A Next.js 16 / Prisma / Auth.js reference library: 67 techniques ingested from one source
document, a guided-discovery questionnaire with a deterministic recommendation engine, a private
experience journal, private media uploads (readings), saved "paths", and a single admin
content-review surface. 74 unit/integration tests and 20 end-to-end scenarios.

## 2. What exists now

| Area | Implemented | Notes |
|---|---|---|
| **Design system — "Sacred Minimalism"** | Tokens for the brief's palette (ivory #F3EEE4, brass #C3AB7D, earth #AD8067, forest #344A3C, stillness #151E19); four time-of-day atmospheres (dark after 17:00 unless the person chooses light); Newsreader / Instrument Sans / Mukta / Tiro Devanagari Hindi; original SVG motifs (cusped arch, jaali, stepwell, water lines, sun path) and seven room scenes. | No stock imagery, no gradient-heavy "AI" look. |
| **Shell, PWA, i18n** | Header, mobile tab bar, footer; manifest, icons, offline fallback service worker; English/Hindi for shell, onboarding and Today. | Hindi coverage elsewhere is partial — see §6. |
| **Today** | Time-of-day greeting, onboarding-driven ritual, mood/energy check-in, continue-where-you-left-off (journeys, courses, bookings, events). | |
| **Onboarding** | Reasons, mood, time available, tone, language, reduce-motion, text-first. Skippable. | |
| **Sanctuary** | 7 rooms, 16 original timed practices with safety notes; immersive player with breath visual, captions, transcript, seek, Media Session. **Sound never starts before the person presses Begin** (verified by e2e). WebAudio ambient/bell, optional device voice. | Practice scripts are original drafts — need expert review. |
| **Journeys** | 8 journeys (7/14/21 days), enrolment, day completion, reflections. No streaks, no guilt mechanics. | |
| **Wisdom library** | Evidence classification on every technique (Established / Emerging / Inconclusive / Traditional / Unsupported), supervision flags, cultural context, references with reviewer-verification state, editorial history, comparison view. | Classifications for 7 techniques are *proposals* backed by real citations and stored as unverified; everything else defaults to "Traditional" until reviewed. No references were invented. |
| **Temple Guide (AI)** | Default provider is **GroqCloud's free tier** (OpenAI-compatible; `openai/gpt-oss-120b`, failing over to `openai/gpt-oss-20b`, then optional paid OpenAI/Anthropic). Provider-agnostic pipeline: deterministic safety layer (English + Hindi), injection screening, intent routing, consent-gated journal/memory context, retrieval over 97 reviewed knowledge chunks, OpenAI + Anthropic adapters with failover, read-only tools, independent output validator, usage/cost/budget tracking, 20 safety eval cases. | **Blocked on one free key** — set `GROQ_API_KEY`. Without it the Guide says plainly that it is not switched on. Crisis/emergency replies (Tele-MANAS 14416, emergency 112) work with no provider. |
| **Journal** | Kinds (experience, reflection, gratitude, free), mood, tags, collections, calendar, insights, voice notes, export (entries, check-ins, sessions, reflections), delete-all; per-entry and global Guide-access consent. | Staff have no permission to read journals — there is no such permission string. |
| **Council (experts)** | Applications, credential upload, verification workflow (verifier cannot verify themselves; regulated clinicians need a registration number), storefronts, services, timezone-aware availability, booking holds, test checkout, confirmation, reschedule/cancel with 24-hour refund policy, Jitsi video room, consultation messages, reviews tied to completed bookings. | Verification can never be bought. Double-booking is prevented by a Postgres exclusion constraint (verified under concurrency). |
| **Professionals** | Dashboard, profile, services, availability, bookings, clients, studio, courses, events, earnings, plan (Essential free / Professional ₹999 / Studio ₹2,999), analytics. | |
| **Studios** | Articles, carousels, printable resources, video/audio (privacy-enhanced YouTube/Vimeo embeds); editorial review before publication; distribution variants for other platforms. | Social publishing APIs are not connected; distribution produces copy-ready variants. |
| **Commons** | Communities, posts, comments, reactions, follows, blocks, reports. Claims screening holds "cures cancer", "stop your medication" etc. for review; crisis posts are held privately. Feed ends with "You're all caught up". | |
| **Academy** | Courses, modules, lessons, progress, completion certificates with public verification page. One free editorial course. | Certificates state they are not professional or medical qualifications. |
| **Experiences** | Events (online / in-person / hybrid), capacity-safe registration with waitlist (verified under concurrency), paid seats via checkout, attendance, feedback. | |
| **Direct UPI (zero fee)** | Members pay the platform's own UPI ID from any UPI app (QR code + `upi://pay` link with amount and reference prefilled), then enter the 12-digit UTR. The payment waits in **/admin/finance/upi** until a finance team member matches it against the bank statement; only then is the purchase fulfilled. Bookings stay reserved for 24 hours (configurable) while that happens. A UTR can settle only one order (unique + format check in the database). Nobody can verify their own payment. Rejection releases the booking/seat and tells the payer why. Refunds are recorded as pending until staff send the money back and log the refund UTR. Off by default; for sales made on behalf of experts it needs a second flag. | **Real money.** There is no automatic confirmation: a UPI link has no callback, so verification is manual. Needs `UPI_PAYEE_VPA`, `UPI_PAYEE_NAME` and the `payments_upi_direct` flag. |
| **Commerce** | Temple Free ₹0, Plus ₹299/mo, Plus Annual ₹2,499/yr — all editable in admin. Integer-paise money, idempotent payments, row-locked exactly-once fulfilment, double-entry ledger that must balance, proportional refunds, GST 18% inclusive on platform fees, invoice numbering, coupons, payouts (prepare → approve). Commission: wellbeing 15%, courses 20%, events 10%; **clinical services 0% unless a flag is switched on**. | **Test provider only.** Razorpay adapter (orders, signature + webhook verification, refunds) is implemented but inert without keys and the `payments_live` flag. |
| **Admin operating system** | Role-segregated: Editor, Moderator, Verifier, Finance, Support, AI admin, Events, plus super-admin. Dashboard, analytics (cohorts under 5 suppressed), users/roles, experts, wisdom/evidence, sanctuary, journeys, content, distribution, academy, events, communities, moderation, bookings, finance (with reconciliation checks), plans, AI, settings/flags/email templates/incidents, support, audit log. Every action is audit-logged. | Editors have no finance access; support has no journal access; nobody has access to consultation notes. Verified by tests. |
| **Policies** | Privacy and terms pages. | Marked as drafts requiring legal review. |

## 3. Demonstration content (clearly separated)

- 4 demonstration experts (`demo-*` slugs, `isDemo = true`) and 3 demonstration events (`demo-` slugs). Every surface that shows them carries a "Demonstration" badge; the Guide labels them as not real practitioners.
- Hidden when the `demo_content` flag is off; omitted entirely when seeding with `SEED_DEMO=false`.
- No testimonials, ratings, customer numbers, revenue figures or clinical outcomes were created.

## 4. Verification — actual results (11 Dec 2026, local)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | clean |
| `npm run lint` | clean (0 errors, 0 warnings) |
| `npm run build` (production) | succeeds |
| `npm run test:unit` | **152 / 152 passed**, 16 files (74 original + 78 new) |
| `npm run test:e2e` (Chromium) | **27 / 27 passed**, 10 spec files (20 original scenarios, updated for new copy/navigation, + 7 new) |
| `npm audit --omit=dev` | 0 critical; 4 high, all via `nodemailer` inside `next-auth` (see §8) |

New automated coverage:

- **Pricing**: commission/GST split balances for every amount tested; disabled commission; fixed fee; coupons; proportional refunds always sum exactly; Razorpay signature and webhook HMAC verification.
- **Payments (real Postgres)**: same idempotency key → same payment; five concurrent confirmations → exactly one fulfilment, one subscription, three ledger rows, ledger sums to zero; key cannot be reused by another user; partial then full refund, refund idempotency, over-refund rejected, ledger back to zero.
- **Booking (real Postgres)**: five clients racing for one slot → exactly one hold, four clean errors, slot no longer offered; expert cannot book self; paid booking confirms with the expert owed ₹1,020 on ₹1,200.
- **Slots**: IST and DST-aware offsets, buffers, lead time; consultation room opens only around a confirmed booking.
- **Events (real Postgres)**: one seat, three concurrent registrations → one confirmed, two waitlisted.
- **RBAC**: segregation of every role; no permission anywhere mentions journals/conversations/consultations; verifier cannot verify own profile; editor cannot refund.
- **Guide**: 11 safety cases (English, Hinglish, Devanagari, emergency, medication change, diagnosis); validator blocks clinician impersonation, diagnosis, dosage, stopping treatment, guarantees, invented evidence, unknown citations; journal tool returns nothing without consent and never another user's entries; crisis reply works with no provider; honest "not switched on" without keys; other users' conversations refused.
- **Moderation and markdown**: claims screening, harassment, XSS-safe rendering.
- **Groq (network stubbed)**: the exact request sent to `api.groq.com/openai/v1/chat/completions`; Guide reports available once `GROQ_API_KEY` exists; 429 on the primary model fails over to the fallback; crisis messages never reach the provider. A real Groq call has **not** been made — no key, and no route to Groq from this environment.
- **Direct UPI (real Postgres)**: provider selection (platform vs expert sales); malformed and reused UTRs refused; another member can't submit for your order; support can't confirm; finance can't confirm their own payment; confirmation fulfils once with a balanced ledger and refuses a second confirmation; booking held ≥ 23 h while checking and released on rejection; refunds pending until the refund UTR is recorded. E2E: subscribe → QR and prefilled `upi://pay` link → bad UTR rejected → good UTR → "checking" state → a finance user confirms in the queue → plan active.
- **E2E**: onboarding → Today; practice creates no AudioContext before Begin, Escape ends; booking a demonstration expert through test checkout; Guide crisis reply in the browser; editor reaches editorial tools but is redirected from finance; another member cannot open someone's journal entry.

Defects found and fixed during verification: header overflow at 320px; Today cards overflowing on phones (grid min-width); long source filename overflowing technique pages; library search debounce overriding a click on a result; harassment screen missing "you should just die"; safety notice not exposed as a heading; staff hitting an out-of-role admin page got an error screen instead of a clear notice.

**Not measured**: no Lighthouse, Core Web Vitals or automated WCAG audit was run, so no scores are claimed. Accessibility work done: semantic landmarks and headings, labelled controls, keyboard-only paths (tested), reduced-motion (tested), focus-visible styles, captions/transcripts, no autoplay. A formal WCAG 2.2 AA audit with assistive technology is still required.

## 5. Credentials and services still required

| Need | Variables / action | Until then |
|---|---|---|
| Paid AI failover (optional) | `OPENAI_API_KEY` and/or `ANTHROPIC_API_KEY`; set per-token prices and monthly budget in /admin/ai | Groq only |
| Free AI | `GROQ_API_KEY` from console.groq.com (no card). Turn on Zero Data Retention in Groq's Data Controls | Guide shows "not switched on" |
| Zero-fee UPI | `UPI_PAYEE_VPA`, `UPI_PAYEE_NAME`, then flip `payments_upi_direct`; someone with the Finance role checking the queue daily | Test provider |
| Card/netbanking payments | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, webhook URL `/api/payments/razorpay/webhook`, then flip `payments_live` | UPI direct or test provider |
| Payouts to experts | A payout provider (e.g. RazorpayX) — not integrated | Payouts are prepared and approved in admin, paid manually |
| Email | `EMAIL_SERVER`, `EMAIL_FROM` | Magic links print to the server log; email templates are stored but not sent |
| Durable media | `BLOB_READ_WRITE_TOKEN` | Uploads disabled in production |
| Production video | A hosted video provider for creator uploads | Only YouTube/Vimeo embeds |
| Social publishing | Platform APIs/OAuth | Copy-ready variants only (`social_publishing_api` off) |
| Analytics | A privacy-respecting provider if wanted | First-party, aggregate in-app analytics only |
| Shared rate limiting | e.g. Upstash Redis | In-memory limiter (single instance) |

## 6. Human review still required before launch

- **Clinical / expert review** of all 16 practice scripts, 8 journeys, editorial articles and the course.
- **Evidence editors** to confirm or revise the 7 proposed classifications and verify each reference; the other 60 techniques need classification.
- **Hindi**: native-speaker review of translated strings; most long-form content is English only.
- **Legal review** of privacy policy, terms, expert agreement, refund policy, certificate wording, DPDP Act 2023 obligations.
- **Chartered accountant review** of GST treatment (18% inclusive on platform fee; expert's own tax responsibilities) and invoicing.
- **Real experts**: genuine applications and genuine verification. The demonstration profiles must be switched off for launch.

## 7. Known limitations

- **Free AI tier**: Groq's free plan is rate-limited per model (the published table showed 30 requests/min and 1,000/day for gpt-oss-120b on 11 Dec 2026; check your console). When both free models are exhausted the Guide says it can't reach the AI service unless a paid key is added. Google's Gemini free tier was deliberately not used: its terms allow Google to use free-tier prompts to improve products, with human review, which is unsuitable for journal and wellbeing conversations.
- **Direct UPI**: verification is by hand; a lapsed booking hold with money received must be refunded manually; refunds are sent by hand; personal UPI IDs may hit daily limits and some apps restrict prefilled-amount links to personal VPAs — use a free business/merchant VPA. Automatic matching (bank SMS/email parsing or a bank API) is not built. Collecting money for experts on a platform UPI ID may need RBI payment-aggregator authorisation, which is why that use has its own flag.

- Free trials are displayed but not enforced by billing; subscriptions do not auto-renew (no recurring mandate integration).
- No scheduled jobs: booking reminders, hold expiry (handled lazily on read), journey nudges and payout runs are manual or on-demand.
- Notifications are in-app only.
- The Jitsi room uses the public meet.jit.si service; a self-hosted or contracted video service is advisable for confidential consultations.
- Search uses Postgres full-text, not semantic search.
- Rate limiter is per-instance.

## 8. Security and production-readiness findings

0. **Next.js was on 16.3.2, which has published critical remote-code-execution advisories** (e.g. GHSA-2xp9-vwfh-vxw4, GHSA-2464-fhr4-w9xw, GHSA-673q-mjm6-r5xr). This branch upgrades to 16.5.1 and patches zod, undici, cross-spawn and source-map-js. **The live production deployment still runs the vulnerable version** until this branch (or at least the dependency upgrade) is deployed. Remaining: `nodemailer` inside `next-auth` (no compatible fix; the vulnerable `raw` message path isn't used by this app).

1. **The production Vercel deployment from ~14 Oct 2026 was uploaded with its `.env` file** in the deployment source (CLI upload). Treat any secret in it as exposed: rotate `AUTH_SECRET` and the database password, then redeploy with a `.vercelignore` (added on this branch) so `.env*` is never uploaded again.
2. **The GitHub repository is public** and contains the source `.docx` guide and a WhatsApp image. Confirm you are entitled to publish both, or make the repository private.
3. **Preview and production share one database.** The Neon integration on the Vercel project applies the same `DATABASE_URL` to production, preview and development. Deploying this branch as a preview would require running the new migrations against the production database. That has deliberately not been done — see the deployment note in the final report. Use a separate Neon branch for previews.
4. `AUTH_SECRET`, `AUTH_URL` and `EMAIL_*` are set for production only; a preview needs its own.
5. Server actions enforce authorisation themselves (not only route middleware); roles are re-read from the database on every request; staff actions are audit-logged; credential documents are viewable only by verifiers, with an audit entry; CSP, HSTS and a restrictive Permissions-Policy are set.
