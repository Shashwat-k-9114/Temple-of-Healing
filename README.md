# Temple of Healing

A calm, credible reference for exploring alternative healing traditions practiced in India — 67 techniques drawn faithfully from a single source document, a guided-discovery flow with an explainable recommendation engine, a private experience journal, and an editorial admin surface for reviewing content imports.

Built with Next.js 16 (App Router, Turbopack), React 19, TypeScript (strict), Tailwind CSS v4, Prisma 6 + PostgreSQL, and Auth.js v5.

---

## Contents

- [Quick start](#quick-start)
- [Architecture](#architecture)
- [Content pipeline](#content-pipeline)
- [Recommendation engine](#recommendation-engine)
- [Auth &amp; demo mode](#auth--demo-mode)
- [Data model](#data-model)
- [Testing](#testing)
- [Deployment](#deployment)
- [Privacy &amp; data handling](#privacy--data-handling)
- [Known limitations](#known-limitations)
- [Discrepancy report: prototype vs. canonical content](#discrepancy-report-prototype-vs-canonical-content)

---

## Quick start

Requirements: Node 22+, npm, Docker Desktop (for local Postgres).

```bash
# 1. Install dependencies
npm install

# 2. Copy env and start Postgres
cp .env.example .env      # already has a generated AUTH_SECRET if you keep the committed .env
docker compose up -d

# 3. Apply the schema
npx prisma migrate dev

# 4. Ingest the canonical content from the .docx and seed the database
npm run content:ingest    # writes content/generated/*.json, validates 67/22/10/35
npm run db:seed           # loads that JSON into Postgres

# 5. Run it
npm run dev                # http://localhost:3000
```

Sign in with **"Continue as demo guest"** on `/sign-in` — no email required. Real magic-link
sign-in also works out of the box: since no `EMAIL_SERVER` is configured by default, the
generated sign-in link is printed to the terminal instead of emailed (look for the boxed
"Demo mode" message after submitting an email).

To explore the editorial admin surface (`/admin`), promote an account you've signed into once:

```bash
npx tsx scripts/promote-admin.ts you@example.com
```

(then sign out and back in — role changes only take effect on a fresh session token).

### Checks

```bash
npm run typecheck   # tsc --noEmit
npm run lint         # eslint
npm run test:unit    # vitest — recommendation engine + content validation
npm run test:e2e     # playwright — 20 end-to-end scenarios
npm run build        # production build
```

---

## Architecture

```
content/
  schema/technique.ts       Canonical Zod schema — single source of truth for a technique's shape
  generated/                 Version-controlled output of the ingestion pipeline (JSON + import report)
  __tests__/                 Schema/count validation tests over the generated content

scripts/
  ingest/parse-docx.ts       Parses the .docx into content/generated/*.json (see below)
  ingest/compare-html-source.ts   Produces the HTML-vs-canonical discrepancy report
  promote-admin.ts           Operator utility: grant ADMIN role by email

prisma/
  schema.prisma              Full data model (see below)
  seed.ts                    Loads content/generated/techniques.json into the database

src/
  app/                       Routes (App Router) — one folder per surface in the product
  components/                Shared UI: header/footer, technique card, guided wizard, forms
  lib/
    auth.ts / auth.config.ts  Auth.js config, split for Edge-runtime compatibility (see below)
    content/                  Data-access layer over Prisma (techniques, tags, filters)
    intake/                   Guided-discovery Zod schema, step metadata, emergency-language screen
    recommendation/           Deterministic scoring engine + unit tests
    actions/                  Server actions (journal, path items, readings, settings, admin, intake)
    storage/media.ts          Local-dev / Vercel Blob media storage adapter

e2e/                          Playwright specs (see Testing)
```

### Why Next.js/Prisma/Auth.js this way

- **Server Components by default**: every page fetches its own data server-side; client
  components exist only where interactivity is unavoidable (the guided wizard, filter bar,
  save/delete buttons, forms with local state).
- **`auth.config.ts` vs. `auth.ts`**: `proxy.ts` (Next's route-level middleware) runs on the
  Edge runtime, which can't load the Prisma adapter or the Email provider's `nodemailer`
  dependency. `auth.config.ts` holds the Edge-safe subset (JWT session callback only, no
  adapter, no providers) and is used by `proxy.ts` to build a lightweight `NextAuth` instance
  just for route-guarding. `auth.ts` holds the full config (Prisma adapter, Email + demo-guest
  providers) and is used everywhere else (server components, actions, the `/api/auth` route).
- **JWT sessions, not database sessions**: the "demo guest" Credentials provider requires JWT
  strategy in Auth.js (credential sign-ins don't go through the adapter's account-linking
  flow). The Prisma adapter still manages `User`/`Account`/`VerificationToken` rows for the
  Email provider and any future OAuth provider; only the `Session` table goes unused.
- **Server Actions over API routes** for mutations (journal CRUD, path items, readings,
  settings, admin) — colocated with the pages that use them, typed end-to-end, no separate
  fetch-and-parse layer. Two REST-style route handlers exist where they earn their keep:
  `/api/journal/export` (a file download, not a page navigation) and `/api/media/[assetId]`
  (an ownership-checked private file stream).

---

## Content pipeline

`Alternative_Healing_Techniques_Guide_Final_67.docx` is parsed directly from its OOXML
(`word/document.xml` + `word/styles.xml`, unzipped with `jszip`, walked with `@xmldom/xmldom`)
— no manual retyping. The source document turned out to be extremely consistently structured
(same 9 section headings, verbatim, for every one of the 67 entries), which made a
state-machine parser reliable:

1. **Category** comes from the `Heading 1` the technique falls under (Physical / Mental /
   Emotional & Spiritual) — structural truth, not the inline "PHYSICAL HEALING Origin: ..."
   label text, which has 10 copy-paste inconsistencies in the source itself (see
   `importNotes` on the affected records, and the warning in `import-report.json`).
2. **Technique boundaries** come from `Heading 2` paragraphs matching `"N. Name"`.
3. **Sections** (Overview, Symptoms & Conditions Addressed, Underlying Causes / Philosophy,
   How It Works, Step-by-Step Method, Effects & Benefits, What to Expect, Precautions, FAQs)
   are detected by exact bold-text match against the known heading set, then narrative
   sections accumulate paragraph text and list sections accumulate `List Paragraph`-styled
   bullets.
4. **Duration/Frequency** and **Origin** are inline-labeled single lines
   (`"Typical Duration / Frequency: ..."`), parsed by stripping the known bold prefix.
5. **Tags** are derived deterministically by keyword match against the technique's own
   overview/symptoms/effects text (`scripts/ingest/tags.ts` / `src/lib/content/tags.ts`) —
   never invented, always traceable to a literal substring in the source.
6. **Evidence status** is a single constant (`traditional_practitioner_reported`) applied
   uniformly, matching the guide's own central disclaimer, rather than an invented
   per-technique clinical judgment.

Output: `content/generated/techniques.json` (the 67 canonical records),
`content/generated/import-report.json` (counts, warnings, pass/fail), and
`content/generated/appendix-reconciliation.json` (the source document's own mapping of its
75 original numbered items down to 67 unique techniques, including the two "best-guess"
interpretations it flags).

**Validation is fail-loud**: `npm run content:ingest` exits non-zero if the count isn't
exactly 67, if the category split isn't exactly 22/10/35, if any slug or name collides, or if
any required section is empty. `npm run db:seed` refuses to write to the database if the last
ingestion didn't pass. `content/__tests__/techniques.test.ts` re-asserts all of this in CI.

The **editorial admin** surface (`/admin/import`, admin-only) re-runs this comparison against
whatever's currently in the database and shows added/changed/unchanged/removed before an
admin applies it — the same `applyTechniqueImport` function backs both the CLI seed script and
this in-app review-and-apply flow.

---

## Recommendation engine

`src/lib/recommendation/engine.ts` — deterministic and rules-based on purpose, not an LLM call:

| Factor | Weight | What it checks |
|---|---|---|
| Goal match | 40 | Overlap between selected goals and the technique's derived tags |
| Touch comfort | 15 | Hands-on techniques vs. stated touch preference |
| Intensity | 15 | Keyword-estimated intensity (gentle/moderate/intensive) vs. preference |
| Category preference | 10 | Stated category preference, if any |
| Time fit | 10 | Parsed minutes from "Typical Duration/Frequency" vs. time available |
| Spiritual openness | 10 | Only applies to Emotional & Spiritual techniques; scaled by a 1–5 slider |

Every run stores its `engineVersion` and factor-level breakdown (`RecommendationReason.factors`)
so a result is always explainable after the fact. Safety handling: user-flagged cautions (e.g.
"currently pregnant") are matched against the **technique's own precautions text** (never an
invented contraindication database) — matches are surfaced prominently on the results page and
apply a scoring penalty by default; a `excludeCautionMatches` option (unit-tested, not yet
wired to a UI toggle) hard-filters instead, for a stricter mode.

`src/lib/recommendation/__tests__/engine.test.ts` covers determinism, ranking order, tie-breaking,
insufficient-data handling, caution flagging vs. hard-exclusion, and result limits.

---

## Auth & demo mode

Three sign-in surfaces, matching what's described in [Architecture](#architecture):

- **Email magic link** — the "real" method. Set `EMAIL_SERVER` (any nodemailer transport URL)
  in production. Locally, the generated link prints to the server console instead.
- **Demo guest** — a one-click Credentials-based account (`DEMO_LOGIN_ENABLED=false` to
  disable it for a real deployment). Never accepts a password, never self-elevates to admin.
- **Admin** — granted out-of-band via `scripts/promote-admin.ts`, never through the UI.

Public content (home, library, technique detail) never requires a session. `proxy.ts` redirects
unauthenticated requests away from `/dashboard`, `/journal`, `/readings`, `/settings`,
`/recommendations`, and `/admin*`; every admin server action re-checks `role === "ADMIN"`
independently (route-guard and mutation-guard are two separate checks by design).

---

## Data model

See `prisma/schema.prisma`. Highlights: `User`/`Account`/`Session`/`VerificationToken` (Auth.js
shape) plus `UserProfile` and `ConsentRecord` (optional personal fields and media are never
collected without a logged consent row); `Technique`/`TechniqueFAQ`/`TechniqueTag` (content,
populated only by the import pipeline); `GuidedIntake` → `RecommendationRun` →
`RecommendationReason` (the full intake-to-recommendation trail, one row per factor); `PathItem`
(saved path, ordered, with status); `JournalEntry`/`JournalEntryTechnique` (many-to-many, one
entry can reference multiple techniques); `MediaAsset` (readings + journal voice notes, adapter
field records whether a file lives on local disk or Vercel Blob); `ContentImport` (audit trail
for every applied content import).

---

## Testing

**Unit** (`npm run test:unit`, Vitest): recommendation engine (8 tests) and content/library-filter
validation (13 tests) — 21 total.

**End-to-end** (`npm run test:e2e`, Playwright, Chromium): 20 scenarios across 8 spec files —
anonymous library browse/search/filter/detail, typed guided discovery through to saved
recommendations, emergency-language screening, resuming a server-persisted interrupted intake,
full journal CRUD (create/edit/search/export/delete) linked to multiple techniques, private
media upload-and-delete with consent gating, non-admin route/action blocking, admin content
review with the 67/22/10/35 count check, keyboard-only navigation, reduced-motion, resilience
with `MediaRecorder`/`getUserMedia` unavailable, and no-horizontal-overflow checks at five
viewports (320/375/768/1280/1920px) with a captured screenshot at each.

Sign-in in tests uses the same magic-link flow a real user would, via a test-only escape hatch:
when `E2E_WRITE_AUTH_LINK=true` (set by `playwright.config.ts`'s `webServer.env`, never in a real
deployment), the generated sign-in link is also written to `.e2e-auth-link.json` for the test
harness to read and navigate to — no shortcut around the actual auth flow.

Two real bugs were caught and fixed by this suite during development, not just simulated:

1. Editing a journal entry in place (no navigation) raced against React's automatic
   form-reset-after-action behavior; fixed by making the form's fields fully controlled state
   and switching the edit path to an explicit submit handler instead of a bare form action.
2. The header's mobile hamburger menu opened visually but its links were unclickable — a CSS
   stacking-context bug (a `position: relative` hero section elsewhere in the DOM was painting
   above the header's absolutely-positioned panel because the header itself never established
   its own stacking context). Fixed by giving the header an explicit `z-30`.

---

## Deployment

Target: Vercel + a managed Postgres (Vercel Postgres, Neon, Supabase, etc.).

1. Provision Postgres, set `DATABASE_URL`.
2. Set `AUTH_SECRET` (generate with `npx auth secret`) and `AUTH_URL` to the production origin.
3. Set `EMAIL_SERVER`/`EMAIL_FROM` for real magic-link delivery, or leave unset only for a
   deliberately-labeled demo deployment.
4. Set `BLOB_READ_WRITE_TOKEN` (Vercel Blob) for durable media storage — without it, uploads
   write to local disk (`.local-storage/`), which does **not** survive across serverless
   instances or redeploys and is only appropriate for local development.
5. Run `npx prisma migrate deploy` against the production database, then `npm run db:seed` once.
6. Set `DEMO_LOGIN_ENABLED=false` unless you want the public demo-guest button live.

Local Postgres for development: `docker-compose.yml` starts a single `postgres:16-alpine`
container matching the default `DATABASE_URL` in `.env.example`.

---

## Privacy & data handling

- Optional personal fields (birth date/time/place, gender) are only ever requested when a
  user opts into a specific reading that uses them, with an explanation shown first, and are
  never required to use the guided-discovery flow.
- Optional media (voice/face/palm references, journal voice notes) require an explicit
  consent checkbox before upload; every grant is logged as a `ConsentRecord` and visible on
  `/settings`. Uploaded files are never publicly listable — `/api/media/[assetId]` checks
  `asset.userId === session.user.id` before streaming anything back.
- No analysis provider is wired up for readings, and the UI says so explicitly rather than
  faking a result — uploads are stored as personal reference material only.
- Journal export (`/api/journal/export`) and account deletion (`/settings`, two-step confirm
  requiring the user to type "DELETE") are both real, working, self-serve controls.
- Server logs never include raw journal/intake free text, uploaded media, or auth tokens.

---

## Known limitations

Being explicit about what depends on something this environment doesn't have, rather than
quietly working around it:

- **Email delivery** is not connected to a real provider here — `EMAIL_SERVER` is unset, so
  magic links print to the console. The code path for a real SMTP/API provider is fully
  implemented (`src/lib/auth.ts`); only the credential is missing.
- **Media storage** defaults to local disk in this environment (no `BLOB_READ_WRITE_TOKEN`
  configured). The Vercel Blob code path (`src/lib/storage/media.ts`) is implemented and
  switches on automatically once that token is set — untested here for lack of the token.
- **No CI pipeline file** is included (e.g. GitHub Actions) — the test/lint/build commands
  above are meant to be wired into whatever CI the deploying team already uses.
- **AI-assisted explanation layer**: the recommendation engine's interface intentionally
  leaves room for an optional LLM-generated explanation on top of the deterministic factors,
  but nothing calls out to one — the deterministic factors are the whole of "why this was
  recommended" today, by design (no paid AI dependency required for correct recommendations).
- Automated responsive coverage (Playwright, 5 viewports, real screenshots) stands in for
  manual device testing, which this environment can't do beyond a single controllable browser
  profile.

---

## Discrepancy report: prototype vs. canonical content

`index.html` (the supplied interaction/visual reference) embeds its own ad-hoc technique
array — useful for the visual language, **not** used as content. Running
`npm run content:ingest` and then `npx tsx scripts/ingest/compare-html-source.ts` (or just
reading `content/generated/html-discrepancy-report.json` after a fresh ingest) regenerates
this comparison against whatever's currently in `content/generated/techniques.json`:

- `index.html` contains **51** technique entries; the canonical Word guide defines **67**.
- **23** names match directly between the two.
- **28** entries exist only in `index.html` — mostly `Ayurveda` split into its constituent
  sub-practices (Panchakarma Detox, Abhyanga, Nasya, Basti, Marma Point Therapy, Rasayana,
  Hatha Yoga Asanas, Jal Neti, Kapalbhati, Surya Namaskar Therapy) plus a handful of
  standalone additions (e.g. Magnet Therapy) that don't appear in the canonical guide at all.
  **None of these were imported.**
- **44** canonical techniques (about two-thirds of the guide) have **no counterpart** in
  `index.html` whatsoever — most of the Emotional & Spiritual category (15D Healing family,
  Zibu Angelic Symbols, Runology, Sigil Healing, Occult Healing Codes, Soul Conferencing, and
  more) simply isn't represented in the prototype at all.

Full entry-by-entry lists are in `content/generated/html-discrepancy-report.json`.

The source `.docx` itself also documents its own consolidation: its appendix
(`content/generated/appendix-reconciliation.json`) maps all 75 originally-numbered items down
to 67 unique techniques — 8 exact duplicates merged (e.g. three separate "Reiki" mentions), and
2 unclear source terms ("Pr actioner" → Pranic Healing, "Monology" → Runology) resolved as
labeled best-guess interpretations, exactly as the guide's own front matter states.
