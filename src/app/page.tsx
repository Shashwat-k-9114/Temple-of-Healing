import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { getTimeContext } from "@/lib/i18n/server";
import { formatINR } from "@/lib/commerce/money";
import { RoomArt } from "@/components/art/room-art";
import { JaaliPattern, Mark, SunPath, WaterLines, Stepwell } from "@/components/art/motifs";
import { Container, EVIDENCE_META, EvidenceBadge } from "@/components/ui/kit";
import { IconArrow } from "@/components/ui/icons";

export const dynamic = "force-dynamic";

const DOORS = [
  { n: "I", name: "Temple Today", href: "/today", body: "A quiet daily page that follows the light — a ritual for the morning, steadiness in the afternoon, rest in the evening." },
  { n: "II", name: "The Sanctuary", href: "/sanctuary", body: "Seven rooms for stillness, release, rest and renewal. Guided sessions that recede into silence once you begin." },
  { n: "III", name: "Journeys", href: "/journeys", body: "Seven to twenty-one day programmes that wait for you. No streaks, no guilt — only returning." },
  { n: "IV", name: "Wisdom", href: "/library", body: "Sixty-seven of India's healing traditions, described faithfully and classified honestly by evidence." },
  { n: "V", name: "Temple Guide", href: "/guide", body: "An AI companion bound by safety rules it cannot talk its way out of. It never diagnoses, prescribes or promises." },
  { n: "VI", name: "Your Journal", href: "/journal", body: "Private by default and by design. Share an entry with the Guide only if you choose — and take it back any time." },
  { n: "VII", name: "The Council", href: "/experts", body: "Psychologists, physicians, yoga and meditation teachers, traditional practitioners — verified, never pay-to-verify." },
  { n: "VIII", name: "Studios, Academy, Experiences & Commons", href: "/discover", body: "Editorial media, courses, workshops and retreats, and a moderated community built for learning rather than scrolling." },
];

export default async function LandingPage() {
  const [viewer, time, rooms, sample, proPlans] = await Promise.all([
    getViewer(),
    getTimeContext(),
    prisma.sanctuaryRoom.findMany({ where: { published: true }, orderBy: { order: "asc" } }),
    prisma.technique.findMany({
      where: { publishState: "PUBLISHED", name: { in: ["Dhyana (Meditation)", "Yoga (General Practice)", "Reiki", "Ayurveda (Doshic Balancing)", "Homeopathy"] } },
      select: { slug: true, name: true, evidenceLevel: true, supervisionRequired: true },
    }),
    prisma.plan.findMany({ where: { audience: "PROFESSIONAL", active: true }, orderBy: { order: "asc" } }),
  ]);
  const featuredRoom = time.part === "morning" ? "renewal" : time.part === "afternoon" ? "balance" : "rest";
  const order = ["ESTABLISHED", "EMERGING", "INCONCLUSIVE", "TRADITIONAL", "UNSUPPORTED"];
  sample.sort((a, b) => order.indexOf(a.evidenceLevel) - order.indexOf(b.evidenceLevel));

  return (
    <div className="overflow-x-clip">
      {/* HERO */}
      <section className="relative">
        <Container className="grid items-center gap-6 pb-16 pt-6 md:gap-10 md:pt-16 md:grid-cols-[1.05fr_0.95fr] md:pb-24 md:pt-16 lg:gap-16">
          <div className="order-2 md:order-1">
            <p className="t-eyebrow rise">A sanctuary for human wellbeing</p>
            <h1 className="rise rise-1 mt-5 font-display text-[clamp(2.6rem,1.8rem+3.6vw,4.6rem)] font-[330] leading-[1.02] tracking-[-0.025em]">
              Return to <em className="font-[300] text-[var(--atmo-accent)]">yourself.</em>
            </h1>
            <p className="t-lede rise rise-2 mt-6 max-w-xl">
              Guided practices that feel like entering a quiet room. Ancient Indian wisdom, described with care and classified with honesty. A private journal, a careful AI companion, and qualified people when you need them.
            </p>
            <div className="rise rise-3 mt-9 flex flex-wrap items-center gap-3">
              <Link href={viewer ? "/today" : "/onboarding"} className="btn btn-primary">
                {viewer ? "Go to Today" : "Begin — it takes a minute"}
              </Link>
              <Link href="/practice/steadying-breath-in-the-moment" className="btn btn-outline">
                Try a one-minute breath
              </Link>
            </div>
            <p className="rise rise-3 mt-5 text-sm text-[var(--atmo-muted)]">No account needed to begin. Sound never plays without your consent.</p>
          </div>

          <div className="relative order-1 mx-auto w-full max-w-[11.5rem] sm:max-w-[16rem] md:order-2 md:max-w-[26rem]">
            <div aria-hidden="true" className="absolute -inset-10 -z-10 rounded-full bg-[radial-gradient(closest-side,var(--atmo-glow),transparent)]" />
            <RoomArt atmosphere={featuredRoom} className="fade-in w-full drop-shadow-[0_30px_40px_rgba(21,30,25,0.18)]" />
            <WaterLines className="mx-auto mt-3 h-8 w-4/5 text-[var(--atmo-accent)]" />
            <div className="mt-2 hidden items-center justify-center gap-3 text-xs text-[var(--atmo-muted)] md:flex">
              <SunPath hour={time.hour} className="h-6 w-16 text-[var(--atmo-ink)]" />
              <span>The temple follows your day</span>
            </div>
          </div>
        </Container>
      </section>

      {/* DOORS */}
      <section className="relative border-y hairline bg-[var(--atmo-surface)]">
        <JaaliPattern opacity={0.06} className="text-[var(--atmo-accent)]" />
        <Container className="relative py-20 md:py-28">
          <div className="grid gap-12 md:grid-cols-[0.8fr_1.2fr]">
            <div className="md:sticky md:top-28 md:self-start">
              <p className="t-eyebrow">One temple, many doors</p>
              <h2 className="t-title mt-4">Everything in one quiet place — and you never need to see all of it.</h2>
              <p className="t-lede mt-5">Start with a single breath. The rest of the temple is here when you are curious.</p>
              <Stepwell className="mt-10 hidden w-64 text-[var(--atmo-accent)] md:block" />
            </div>
            <ol className="divide-y hairline border-y hairline">
              {DOORS.map((d) => (
                <li key={d.n}>
                  <Link href={d.href} className="group grid grid-cols-[3.25rem_1fr_auto] items-baseline gap-4 py-6">
                    <span className="font-display text-xl italic text-[var(--brass-text)] [[data-atmosphere=evening]_&]:text-[var(--brass)]">{d.n}</span>
                    <span>
                      <span className="font-display text-[1.45rem] leading-tight group-hover:underline group-hover:decoration-[var(--brass)] group-hover:underline-offset-4">{d.name}</span>
                      <span className="mt-1.5 block text-[0.95rem] leading-relaxed text-[var(--atmo-muted)]">{d.body}</span>
                    </span>
                    <IconArrow size={18} className="text-[var(--atmo-muted)] transition-transform group-hover:translate-x-1" />
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </section>

      {/* ROOMS */}
      <section className="py-20 md:py-28">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-xl">
              <p className="t-eyebrow">The Sanctuary</p>
              <h2 className="t-title mt-4">Seven rooms. Each with its own light.</h2>
            </div>
            <Link href="/sanctuary" className="btn btn-outline">
              Enter the Sanctuary
            </Link>
          </div>
          <ul className="scrollbar-none mt-12 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 md:grid md:grid-cols-7 md:gap-4 md:overflow-visible">
            {rooms.map((r, i) => (
              <li key={r.id} className="w-[42vw] max-w-[11rem] shrink-0 snap-start md:w-auto md:max-w-none" style={{ marginTop: `${(i % 2) * 1.5}rem` }}>
                <Link href={`/sanctuary/${r.slug}`} className="group block">
                  <RoomArt atmosphere={r.atmosphere} className="w-full transition-transform duration-700 group-hover:-translate-y-1" />
                  <p className="mt-3 font-display text-[1.05rem] leading-snug">{r.name.replace("The ", "")}</p>
                  <p className="mt-0.5 text-xs text-[var(--atmo-muted)]">{r.tagline}</p>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* EVIDENCE */}
      <section className="border-y hairline bg-[var(--atmo-surface)] py-20 md:py-28">
        <Container className="grid gap-14 md:grid-cols-2">
          <div>
            <p className="t-eyebrow">Wisdom, with integrity</p>
            <h2 className="t-title mt-4">Meditation and astrology are not the same kind of claim. We say so.</h2>
            <p className="t-lede mt-5">
              Every tradition in the library carries a transparent classification — from research-supported uses to claims that research has not supported — with references and an editorial history you can read.
            </p>
            <Link href="/studios/how-we-classify-evidence" className="mt-8 inline-flex items-center gap-2 text-[0.95rem] underline decoration-[var(--brass)] underline-offset-4">
              How we classify evidence <IconArrow size={16} />
            </Link>
          </div>
          <div>
            <ol className="space-y-3">
              {order.map((lvl) => (
                <li key={lvl} className="flex items-start gap-4 border-b hairline pb-3">
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-full" style={{ background: EVIDENCE_META[lvl].tone }} aria-hidden="true" />
                  <div>
                    <p className="font-medium">{EVIDENCE_META[lvl].label}</p>
                    <p className="text-sm text-[var(--atmo-muted)]">{EVIDENCE_META[lvl].description}</p>
                  </div>
                </li>
              ))}
            </ol>
            {sample.length > 0 && (
              <div className="mt-8">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--atmo-muted)]">From the library</p>
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-3">
                  {sample.map((t) => (
                    <li key={t.slug} className="flex items-center gap-2 text-sm">
                      <Link href={`/library/${t.slug}`} className="hover:underline">
                        {t.name}
                      </Link>
                      <EvidenceBadge level={t.evidenceLevel} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Container>
      </section>

      {/* PRINCIPLES */}
      <section className="py-20 md:py-28">
        <Container width="narrow">
          <div className="divider-ornament">
            <Mark size={22} />
          </div>
          <h2 className="t-title mt-8 text-center">Built to care for you, not to keep you scrolling.</h2>
          <dl className="mt-14 grid gap-x-12 gap-y-10 sm:grid-cols-2">
            {[
              ["Your journal is yours", "Private by default. Never part of a profile, a feed, an expert dashboard or advertising. Export or delete it whenever you like."],
              ["An AI with limits", "Temple Guide never diagnoses, prescribes, claims divine authority or invents research. Crisis messages reach human help first — even when the AI is switched off."],
              ["Verification you can trust", "Experts are reviewed against their credentials. Verification can't be bought, and regulated clinicians are clearly distinguished."],
              ["No streaks, no guilt", "Journeys pause and wait. We measure whether practice helped — by your own account — not how long you stayed."],
            ].map(([t, b]) => (
              <div key={t}>
                <dt className="font-display text-xl">{t}</dt>
                <dd className="mt-2 text-[0.95rem] leading-relaxed text-[var(--atmo-muted)]">{b}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      {/* PROFESSIONALS */}
      <section className="on-dark relative overflow-hidden bg-[var(--stillness)] py-20 text-[#efe9dd] md:py-28" data-atmosphere="evening">
        <JaaliPattern opacity={0.07} className="text-[var(--brass)]" />
        <Container className="relative grid gap-12 md:grid-cols-[1.1fr_0.9fr] md:items-center">
          <div>
            <p className="t-eyebrow">Temple Professionals</p>
            <h2 className="t-title mt-4">A home for your practice — clients, content, courses and sessions, in one considered place.</h2>
            <p className="mt-5 max-w-xl text-[1.02rem] leading-relaxed text-[#cfc9bb]">
              A verified storefront, conflict-proof scheduling, secure video sessions, payments and payouts, publishing and courses. Regulated clinicians are never charged percentage commissions on consultations unless approved under professional rules.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/pro/apply" className="btn btn-brass">
                Apply as a professional
              </Link>
              <Link href="/membership#professionals" className="btn btn-outline !border-[rgba(239,233,221,0.3)] !text-[#efe9dd]">
                See plans
              </Link>
            </div>
          </div>
          <ul className="grid gap-px overflow-hidden rounded-[var(--radius-lg)] border border-[rgba(239,233,221,0.14)] bg-[rgba(239,233,221,0.14)]">
            {proPlans.map((p) => (
              <li key={p.code} className="flex items-baseline justify-between gap-4 bg-[var(--stillness)] px-6 py-5">
                <div>
                  <p className="font-display text-xl">{p.name}</p>
                  <p className="text-sm text-[#b7b4a8]">{p.tagline}</p>
                </div>
                <p className="font-display text-xl text-[var(--brass)]">{p.pricePaise === 0 ? "Free" : `${formatINR(p.pricePaise)}/mo`}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* CLOSE */}
      <section className="py-24 text-center md:py-32">
        <Container width="text">
          <Mark size={40} className="mx-auto text-[var(--atmo-accent)]" />
          <p className="mt-8 font-display text-[clamp(2rem,1.6rem+2vw,3rem)] font-[330] leading-tight">
            Begin with one breath.
            <br />
            <span className="italic text-[var(--atmo-muted)]">The temple will wait.</span>
          </p>
          <div className="mt-10 flex justify-center gap-3">
            <Link href={viewer ? "/today" : "/onboarding"} className="btn btn-primary">
              {viewer ? "Go to Today" : "Begin"}
            </Link>
          </div>
        </Container>
      </section>
    </div>
  );
}
