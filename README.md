# Temple of Healing

A calm, credible reference for exploring alternative healing traditions practiced in India — 67 techniques drawn faithfully from a single source document, a guided-discovery flow with an explainable recommendation engine, a private experience journal, and an editorial admin surface for reviewing content imports.

Built with Next.js 16 (App Router, Turbopack), React 19, TypeScript (strict), Tailwind CSS v4, Prisma 6 + PostgreSQL, and Auth.js v5.

> **Ecosystem transformation.** On the `transformation` branch the library has grown into a full wellbeing platform — Today, Sanctuary, Journeys, Temple Guide (governed AI), Council (verified experts and bookings), Studios, Commons, Academy, Experiences, memberships and a role-segregated admin. What is implemented, verified, demonstration-only and still blocked on credentials or human review is documented in **[TRANSFORMATION.md](TRANSFORMATION.md)**. The sections below describe the original library, which is preserved.

---

## Contents

- [Quick start](#quick-start)
- [Architecture](#architecture)
- [Content pipeline](#content-pipeline)
- [Recommendation engine](#recommendation-engine)
- [Auth &amp; demo mode](#auth--demo-mode)
- [Data model](#data-model)
- [Testing](#testing)
- [Continuous integration](#continuous-integration)
- [Deployment](#deployment)
- [Security](#security)
- [Privacy &amp; data handling](#privacy--data-handling)
- [Known limitations](#known-limitations)
- [Discrepancy report: prototype vs. canonical content](#discrepancy-report-prototype-vs-canonical-content)

---

## Quick start

Requirements: Node 22+, npm, Docker Desktop (for local Postgres).

```bash
# 1. Copy env and start Postgres FIRST — see note below on why this comes
#    before `npm install`.
cp .env.example .env      # already has a generated AUTH_SECRET if you keep the committed .env
docker compose up -d

# 2. Install dependencies
npm install

# 3. Apply the schema
npx prisma migrate dev

# 4. Ingest the canonical content from the .docx and seed the database
npm run content:ingest    # writes content/generated/*.json, validates 67/22/10/35
npm run db:seed           # loads that JSON into Postgres

# 5. Run it
npm run dev                # http://localhost:3000
```

`.env` is created _before_ `npm install` deliberately: installing runs a `postinstall`
script (`prisma generate`) that reads `DATABASE_URL` while generating the Prisma Client.
If you install first and create `.env` afterward, running `npx prisma migrate dev` (which
regenerates the client itself) or a manual `npx prisma generate` afterward fixes it — this
only matters for the exact command sequence, not for anything about the schema or code.

````

Sign in with **"Continue as demo guest"** on `/sign-in` — no email required. Real magic-link
sign-in also works out of the box: since no `EMAIL_SERVER` is configured by default, the
generated sign-in link is printed to the terminal instead of emailed (look for the boxed
"Demo mode" message after submitting an email).

To explore the editorial admin surface (`/admin`), promote an account you've signed into once:

```bash
npx tsx scripts/promote-admin.ts you@example.com
````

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

| Factor              | Weight | What it checks                                                           |
| ------------------- | ------ | ------------------------------------------------------------------------ |
| Goal match          | 40     | Overlap between selected goals and the technique's derived tags          |
| Touch comfort       | 15     | Hands-on techniques vs. stated touch preference                          |
| Intensity           | 15     | Keyword-estimated intensity (gentle/moderate/intensive) vs. preference   |
| Category preference | 10     | Stated category preference, if any                                       |
| Time fit            | 10     | Parsed minutes from "Typical Duration/Frequency" vs. time available      |
| Spiritual openness  | 10     | Only applies to Emotional & Spiritual techniques; scaled by a 1–5 slider |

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

_Current totals on the `transformation` branch: 137 unit/integration tests (13 files) and 26 end-to-end scenarios (9 files), all passing — see [TRANSFORMATION.md §4](TRANSFORMATION.md#4-verification--actual-results-11-dec-2026-local). The breakdown below is the original suite, still included._

**Unit/integration** (`npm run test:unit`, Vitest): 74 tests across 8 files —

- Recommendation engine (8) and content/library-filter validation (13).
- HTML-discrepancy extraction and the ten-inconsistency content audit (14 + 9), including
  regression coverage proving a UI-only picker option (`"Something not listed here"`) can never
  be miscounted as a technique.
- Media storage adapter selection, MIME/magic-byte validation, and the production fail-closed
  behavior when durable storage isn't configured (12).
- The in-memory rate limiter (5).
- **Authorization/data-isolation, against a real Postgres database (13)** — proves, for real
  rows created by two distinct users: User B cannot delete or edit User A's saved path items or
  reorder using A's technique id; User B cannot read, edit, or delete User A's journal entries;
  User B cannot delete User A's uploaded media; a client-supplied `intakeId` belonging to User A
  cannot be hijacked by User B (the fixed IDOR — see Security section); admin-only actions
  (`toggleTechniquePublishState`, `runContentImport`) reject both a signed-in non-admin and an
  unauthenticated caller; and in every case the _other_ user's underlying row is asserted
  unchanged afterward, not just that the call itself was rejected (see [Security](#security)).

**End-to-end** (`npm run test:e2e`, Playwright, Chromium): 20 scenarios across 8 spec files —
anonymous library browse/search/filter/detail, typed guided discovery through to saved
recommendations, emergency-language screening, resuming a server-persisted interrupted intake,
full journal CRUD (create/edit/search/export/delete) linked to multiple techniques, private
media upload-and-delete with consent gating, non-admin route/action blocking, admin content
review with the 67/22/10/35 count check, keyboard-only navigation, reduced-motion, resilience
with `MediaRecorder`/`getUserMedia` unavailable, and no-horizontal-overflow checks at five
viewports (320/375/768/1280/1920px) with a captured screenshot at each. A separate manual pass
(not part of the committed suite) additionally inspected every principal surface — including
authenticated pages, the admin import review, and dialogs/empty/validation/error states — at
320/390/768/1366/1440/1920px; it caught and fixed two real layout bugs (see below).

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
3. The desktop nav (`hidden md:flex`) plus a signed-in user's email address and sign-out button
   didn't actually fit in a 768px-wide tablet viewport, forcing horizontal scroll on every
   authenticated page. Fixed by raising the breakpoint to `lg:` (1024px) for both the desktop
   nav and its complementary mobile-hamburger trigger, so the tablet width gets the hamburger
   menu instead of a nav bar that doesn't fit.
4. The native `<input type="file">` on `/readings`' upload forms had no width constraint, so its
   intrinsic rendered width forced a few pixels of horizontal overflow at the narrowest (320px)
   viewport. Fixed with `max-w-full`.

---

## Deployment

Target: Vercel + a managed Postgres (Vercel Postgres, Neon, Supabase, etc.).

1. Set `DATABASE_URL`, `AUTH_SECRET` (generate with `npx auth secret`), `EMAIL_SERVER`/
   `EMAIL_FROM`, and `BLOB_READ_WRITE_TOKEN` as real deployment-platform environment variables
   **before** the platform runs `npm install` — the `postinstall` script (`prisma generate`)
   reads `DATABASE_URL` while generating the client. Vercel and most other platforms already
   apply project env vars before running install/build commands, so this is the default, not
   an extra step.
2. Set `AUTH_URL` to the production origin.
3. Provision Postgres and apply the schema: `npx prisma migrate deploy`, then `npm run db:seed`
   once.
4. If `EMAIL_SERVER` is left unset, the deployment runs in demo/console-link mode — fine for a
   deliberately-labeled demo, not for a real user-facing launch.
5. If `BLOB_READ_WRITE_TOKEN` is left unset in a production runtime, uploads are **disabled**
   with a clear in-app message (not silently written to ephemeral local disk) — see
   `src/lib/storage/media.ts`. The rest of the app keeps working normally.
6. Set `DEMO_LOGIN_ENABLED=false` unless you want the public demo-guest button live.
7. `.github/workflows/ci.yml` (see [Continuous integration](#continuous-integration)) should be
   green on the commit you deploy — it never touches this production environment itself, but is
   the gate that should run before anything reaches it.

Local Postgres for development: `docker-compose.yml` starts a single `postgres:16-alpine`
container matching the default `DATABASE_URL` in `.env.example`.

---

## Security

- **Authorization is enforced server-side, per action** — every server action and route
  handler that touches user-specific or admin-only data re-derives the session itself
  (`await auth()`) and checks ownership/role before reading or mutating anything; nothing
  trusts a client-supplied user id or role. This is exercised by 13 negative Vitest
  integration tests against a real database (see [Testing](#testing)) plus the
  `admin-access.spec.ts` and `anonymous-library.spec.ts` Playwright specs.
- **A real IDOR was found and fixed during this hardening pass**:
  `submitIntakeAndGetRecommendations` accepted a client-supplied `intakeId` and updated it
  without checking that it belonged to the calling user — a signed-in user could have
  overwritten and submitted another user's in-progress guided intake. Fixed by verifying
  `existing.userId === session.user.id` before using the client-supplied id, falling back to
  creating a fresh intake otherwise (`src/lib/actions/intake.ts`).
- **An orphaned-media bug was found and fixed**: replacing a journal entry's voice note left
  the old file and `MediaAsset` row behind indefinitely. `updateJournalEntry` now deletes the
  replaced file/row after the entry update succeeds (`src/lib/actions/journal.ts`).
- **`/api/media/[assetId]` never exposes a raw storage URL** — even on the Vercel Blob
  adapter, the route fetches the bytes server-side and streams them back after an ownership
  check, rather than redirecting the browser to the (otherwise-public) blob URL.
- **CSRF**: all authenticated mutations are Next.js Server Actions, which validate the
  request's `Origin` header against the deployment's own origin by default — a cross-site
  form post can't invoke them. The two REST-style route handlers
  (`/api/journal/export`, `/api/media/[assetId]`) are both simple `GET`s with no side effects,
  so they carry no separate CSRF surface.
- **Security headers & CSP** (`next.config.ts`): `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  a locked-down `Permissions-Policy` (camera/microphone/geolocation all denied — the readings
  upload flow only ever uses a plain file `<input>`, never live device capture), and a
  `Content-Security-Policy` that only allows self-hosted scripts/styles/fonts/connections
  (`'unsafe-eval'` is added to `script-src` **only** when `NODE_ENV !== "production"`, because
  React's dev mode needs it for its own debugging — verified absent from a production build).
- **Rate limiting** (`src/lib/rate-limit.ts`) on: magic-link requests (per email), the
  demo-guest credential login (per IP), guided-intake submission, journal voice-note/reading
  uploads, journal export, and the two admin actions — see the limitation note above about its
  single-instance scope.
- **Uploads**: MIME type is checked against a fixed allowlist, image uploads are additionally
  verified against known magic bytes (PNG/JPEG/WEBP) so a relabeled file can't slip through,
  the stored file extension always comes from that allowlist (never the client-supplied
  filename — no extension-smuggling or path-traversal surface via the filename), and there's a
  15MB size cap.
- **Exports**: the journal export is JSON, not CSV, so there is no spreadsheet
  formula-injection surface (`=`, `+`, `-`, `@` leading characters) to sanitize.
- **No source maps ship in production** — `.next/static` after `npm run build` contains zero
  `.map` files (Next's `productionBrowserSourceMaps` default of `false` is left as-is).
- **Logs never include** raw journal/intake free text, uploaded media bytes, signed storage
  URLs, or auth tokens/secrets.
- **`.env` is gitignored**; `.env.example` documents every variable with no real secret in it.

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

## Continuous integration

`.github/workflows/ci.yml` runs on every pull request and on pushes to `master`, entirely
against ephemeral, isolated infrastructure it creates for itself:

- A `postgres:16-alpine` **service container** local to the job — never a shared or production
  database. `DATABASE_URL`, `AUTH_SECRET`, and every other env var the job uses are fixed,
  obviously-fake, CI-only values declared in the workflow file itself, not repository secrets.
- `EMAIL_SERVER` is left empty (demo/console mode) — CI never sends real email.
- `BLOB_READ_WRITE_TOKEN` is left empty — CI never touches production (or any real) Blob
  storage; media-dependent code paths run against the local-disk adapter only.
- Admin access in tests is granted the same way a real operator would grant it
  (`scripts/promote-admin.ts` against the job's own throwaway database) — never by special-casing
  auth in CI, and never against anything but that job's disposable Postgres instance.

Three jobs: `static-checks` (format, lint, typecheck, `prisma validate`, and the content
drift check — no database needed), `test-and-build` (migrate → ingest → seed → `test:unit`
→ `build`), and `e2e` (same setup, then Playwright). Pull requests run the **full** 20-spec
Playwright suite; pushes to `master` run a smoke subset — `admin-access`, `anonymous-library`,
`guided-discovery`, `journal-crud` — chosen specifically because it still covers the
authorization/access-control and public-vs-private boundary journeys rather than skipping
security coverage for speed. The full suite (including `accessibility-and-resilience`,
`media-upload`, `resume-intake`, `responsive`) always runs on PRs before anything merges.

---

## Known limitations

Being explicit about what depends on something this environment doesn't have, rather than
quietly working around it:

- **Email delivery** is not connected to a real provider here — `EMAIL_SERVER` is unset, so
  magic links print to the console. The code path for a real SMTP/API provider is fully
  implemented (`src/lib/auth.ts`); only the credential is missing.
- **Media storage**: in development/test (`NODE_ENV != production`), uploads always use the
  local-disk adapter, regardless of `BLOB_READ_WRITE_TOKEN` — fine for this environment, and
  what CI uses. In a **production** runtime (`NODE_ENV=production`) with no
  `BLOB_READ_WRITE_TOKEN` configured, the app does **not** silently fall back to local disk —
  `storeMedia()` throws `MediaStorageNotConfiguredError` and the upload UI disables itself
  with a clear message instead of accepting a file it can't durably keep (see
  `src/lib/storage/media.ts`, `isMediaUploadEnabled()`). The Vercel Blob code path is
  implemented and switches on automatically once that token is set — untested against a real
  Blob account here for lack of the token, though the local/production branching itself is
  covered by `src/lib/storage/__tests__/media.test.ts`.
- **Rate limiting** (`src/lib/rate-limit.ts`) is an in-memory fixed-window limiter — correct
  for a single instance (this deployment, or any one serverless invocation), but it does not
  share state across multiple instances/regions. A multi-instance production deployment should
  swap it for a shared store (e.g. Upstash Redis) behind the same `checkRateLimit`/
  `enforceRateLimit` interface; nothing else in the app needs to change.
- **`nodemailer` advisory (GHSA-p6gq-j5cr-w38f)**: a transitive dependency of `next-auth`'s
  Email provider, with no patched version published upstream as of this writing. The
  vulnerable path requires the _caller_ to pass a `raw` message option built from untrusted
  input — this app never does; the Email provider's message is always built from a fixed
  template, never from user-supplied raw MIME content. Tracked upstream, not app-exploitable
  here, and re-checked by `npm audit` on every CI run.
- **AI-assisted explanation layer**: the recommendation engine's interface intentionally
  leaves room for an optional LLM-generated explanation on top of the deterministic factors,
  but nothing calls out to one — the deterministic factors are the whole of "why this was
  recommended" today, by design (no paid AI dependency required for correct recommendations).
- Automated responsive coverage (Playwright's `responsive.spec.ts`, 5 viewports, plus a
  separate manual pass at 320/390/768/1366/1440/1920px across every principal surface with
  saved screenshots — see `e2e/screenshots/manual-responsive-inspection/`, gitignored like all
  other test evidence) stands in for manual device testing, which this environment can't do
  beyond a single controllable browser profile.

---

## Discrepancy report: prototype vs. canonical content

`index.html` (the supplied interaction/visual reference) embeds its own `TECHNIQUES` data
array — useful for the visual language, **not** used as content. Running
`npm run content:ingest` and then `npx tsx scripts/ingest/compare-html-source.ts` (or just
reading `content/generated/html-discrepancy-report.json` after a fresh ingest) regenerates
this comparison against whatever's currently in `content/generated/techniques.json`.

**Methodology**: `index.html`'s literal `const TECHNIQUES = [...]` array is parsed as real JS
values in an isolated VM context (`scripts/ingest/extract-html-techniques.ts`), not matched
with a best-effort text regex — the array is multi-line, double-quoted JS, and an earlier
regex tuned for a single-line/single-quoted shape silently matched zero real records while a
now-removed fallback path over-counted a UI-only picker option as if it were a 51st technique.
Both failure modes are covered by regression tests (see below).

A separate `options` array — built at render time for the experience-log picker via
`TECHNIQUES.map(...).concat([{ id: "other", name: "Something not listed here" }])` — adds one
auxiliary "Something not listed here" UI option. **This is not a technique record and is
never counted as one** in any figure below.

- `index.html`'s `TECHNIQUES` array contains **50** real technique records, plus the **1**
  auxiliary picker option described above (excluded from every count that follows). The
  canonical Word guide defines **67** techniques.
- **23** names match directly between the two.
- **27** entries exist only in `index.html` — mostly `Ayurveda` split into its constituent
  sub-practices (Panchakarma Detox, Abhyanga, Nasya, Basti, Marma Point Therapy, Rasayana,
  Hatha Yoga Asanas, Jal Neti, Kapalbhati, Surya Namaskar Therapy) plus standalone additions
  (Magnet Therapy, Biofield Therapy/Therapeutic Touch, Cupping Therapy, Su Jok Therapy,
  Pranayama, Trataka, Yoga Nidra, Kundalini Yoga, Sound Therapy/Singing Bowl Healing, Nada
  Yoga, Upvas, Emotional Freedom Technique, Chromotherapy, Shirodhara, Ratna Chikitsa,
  Havan/Yagna, Music Therapy) that don't appear in the canonical guide at all.
  **None of these were imported.**
- **44** canonical techniques (about two-thirds of the guide) have **no counterpart** in
  `index.html` whatsoever — most of the Emotional & Spiritual category (15D Healing family,
  Zibu Angelic Symbols, Runology, Sigil Healing, Occult Healing Codes, Soul Conferencing, and
  more) simply isn't represented in the prototype at all.

23 + 27 = 50 (all real `TECHNIQUES` records accounted for); 23 + 44 = 67 (all canonical
techniques accounted for) — both sums are asserted by
`scripts/ingest/__tests__/extract-html-techniques.test.ts`, which also proves the auxiliary
picker option can never be misclassified as a technique (a synthetic-HTML regression test, plus
an assertion against the real `index.html`).

Full entry-by-entry lists are in `content/generated/html-discrepancy-report.json`.

The source `.docx` itself also documents its own consolidation: its appendix
(`content/generated/appendix-reconciliation.json`) maps all 75 originally-numbered items down
to 67 unique techniques — 8 exact duplicates merged (e.g. three separate "Reiki" mentions), and
2 unclear source terms ("Pr actioner" → Pranic Healing, "Monology" → Runology) resolved as
labeled best-guess interpretations, exactly as the guide's own front matter states.
