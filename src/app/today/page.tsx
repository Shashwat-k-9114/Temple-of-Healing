import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { getT, getTimeContext } from "@/lib/i18n/server";
import { getPrefs } from "@/lib/today/prefs";
import { curatePractices, dayOfYear, reflectionPrompt } from "@/lib/today/curate";
import { isEnabled } from "@/lib/platform/flags";
import { adoptAnonymousPrefs } from "@/lib/actions/today";
import { RoomArt } from "@/components/art/room-art";
import { SunPath, WaterLines } from "@/components/art/motifs";
import { Container, PracticeTile, Section } from "@/components/ui/kit";
import { IconArrow, IconCalendar, IconJournal } from "@/components/ui/icons";
import { CheckIn } from "./check-in";
import { hoursAgo } from "@/lib/clock";

export const metadata: Metadata = { title: "Today" };
export const dynamic = "force-dynamic";

const PART_ROOM = { morning: "garden-of-renewal", afternoon: "forest-of-balance", evening: "chamber-of-rest", night: "chamber-of-rest" } as const;

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const [{ welcome }, viewer, { t, lang }, time] = await Promise.all([searchParams, getViewer(), getT(), getTimeContext()]);
  if (viewer) await adoptAnonymousPrefs();
  const { prefs, onboarded } = await getPrefs(viewer?.id);
  const seed = dayOfYear();

  const since = hoursAgo(18);
  const [practices, room, latestMood, enrollment, upcoming, registrations, courseEnrollment, favoritesCount, article, demoOn] = await Promise.all([
    prisma.practice.findMany({ where: { published: true }, include: { room: { select: { atmosphere: true } } } }),
    prisma.sanctuaryRoom.findUnique({ where: { slug: PART_ROOM[time.part] } }),
    viewer ? prisma.moodCheckIn.findFirst({ where: { userId: viewer.id, createdAt: { gte: since } }, orderBy: { createdAt: "desc" } }) : null,
    viewer
      ? prisma.journeyEnrollment.findFirst({
          where: { userId: viewer.id, completedAt: null },
          orderBy: { startedAt: "desc" },
          include: { journey: { include: { days: { orderBy: { day: "asc" }, include: { practice: true } } } }, completions: { select: { dayId: true } } },
        })
      : null,
    viewer
      ? prisma.booking.findMany({ where: { clientId: viewer.id, status: "CONFIRMED", startsAt: { gte: new Date() } }, orderBy: { startsAt: "asc" }, take: 2, include: { expert: true, service: true } })
      : [],
    viewer
      ? prisma.eventRegistration.findMany({ where: { userId: viewer.id, status: "CONFIRMED", event: { startsAt: { gte: new Date() } } }, include: { event: true }, take: 2 })
      : [],
    viewer ? prisma.courseEnrollment.findFirst({ where: { userId: viewer.id, completedAt: null }, include: { course: true }, orderBy: { enrolledAt: "desc" } }) : null,
    viewer ? prisma.favorite.count({ where: { userId: viewer.id } }) : 0,
    prisma.contentItem.findFirst({
      where: { status: "PUBLISHED", type: { in: ["ARTICLE", "RESEARCH_EXPLAINER"] }, ...(prefs?.reasons.includes("sleep") ? { topics: { has: "sleep" } } : {}) },
      orderBy: { publishAt: "desc" },
    }),
    isEnabled("demo_content"),
  ]);

  const lite = practices.map((p) => ({ id: p.id, slug: p.slug, title: p.title, kind: p.kind, durationSec: p.durationSec, premium: p.premium, atmosphere: p.room?.atmosphere ?? "stillness" }));
  const curated = curatePractices(lite, { part: time.part, reasons: prefs?.reasons ?? [], minutes: prefs?.minutes, mood: latestMood?.mood, familiarity: prefs?.familiarity, daySeed: seed }, 5);
  const [ritual, ...more] = curated;

  const nextDay = enrollment ? enrollment.journey.days.find((d) => !enrollment.completions.some((c) => c.dayId === d.id)) : null;
  const wantsExpert = prefs?.reasons.some((r) => ["expert", "difficult_time", "emotions"].includes(r));
  const experts = wantsExpert
    ? await prisma.expertProfile.findMany({ where: { status: "VERIFIED", ...(demoOn ? {} : { isDemo: false }) }, orderBy: [{ isDemo: "asc" }, { verifiedAt: "desc" }], take: 3 })
    : [];

  const greeting = t(`greeting.${time.part}` as "greeting.morning");
  const name = viewer?.name && !viewer.isDemoUser ? viewer.name.split(" ")[0] : null;
  const dateLabel = new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: time.timeZone }).format(new Date());

  return (
    <div className="pb-10">
      {/* Threshold */}
      <section className="relative overflow-hidden border-b hairline">
        <div aria-hidden="true" className="absolute inset-x-0 -top-40 h-[32rem] bg-[radial-gradient(closest-side,var(--atmo-glow),transparent)]" />
        <Container className="relative grid gap-8 pb-10 pt-8 md:grid-cols-[1fr_auto] md:items-end md:pb-14 md:pt-14">
          <div>
            <p className="t-eyebrow rise">{dateLabel}</p>
            <h1 className="t-display rise rise-1 mt-3">
              {greeting}
              {name ? <span className="italic">, {name}</span> : null}.
            </h1>
            <p className="t-lede rise rise-2 mt-3 max-w-xl">
              {time.part === "morning" && "Begin gently. One practice is enough."}
              {time.part === "afternoon" && "The middle of the day. A pause can change its shape."}
              {time.part === "evening" && "The day is closing. Let it."}
              {time.part === "night" && "It's late. Rest is the practice now."}
              {room && (
                <>
                  {" "}
                  <Link href={`/sanctuary/${room.slug}`} className="underline decoration-[var(--brass)] underline-offset-4">
                    {room.name}
                  </Link>{" "}
                  is quiet.
                </>
              )}
            </p>
          </div>
          <SunPath hour={time.hour} className="hidden h-20 w-48 text-[var(--atmo-ink)] md:block" />
        </Container>
      </section>

      <Container>
        {welcome && (
          <p role="status" className="rise mt-6 rounded-[var(--radius-md)] border hairline px-4 py-3 text-sm">
            Welcome. Today has been shaped around what you shared — you can change it any time in <Link href="/you/settings" className="underline">your settings</Link>.
          </p>
        )}
        {!onboarded && (
          <div className="rise mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-lg)] border hairline bg-[var(--atmo-surface)] px-5 py-4">
            <p className="text-[0.95rem]">Tell us a little about what brings you here, and Today will be shaped around it.</p>
            <Link href="/onboarding" className="btn btn-outline btn-sm">
              Personalise (1 minute)
            </Link>
          </div>
        )}

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.25fr_0.75fr]">
          {/* Ritual */}
          {ritual && (
            <section aria-labelledby="ritual-h">
              <p className="t-eyebrow">{t("today.ritual")}</p>
              <Link href={`/practice/${ritual.item.slug}`} className="group mt-4 grid items-end gap-6 sm:grid-cols-[13rem_1fr]">
                <RoomArt atmosphere={ritual.item.atmosphere} className="w-40 transition-transform duration-700 group-hover:-translate-y-1 sm:w-full" />
                <div className="pb-2">
                  <h2 id="ritual-h" className="t-title group-hover:underline group-hover:decoration-[var(--brass)] group-hover:decoration-1 group-hover:underline-offset-8">
                    {ritual.item.title}
                  </h2>
                  <p className="mt-2 text-sm text-[var(--atmo-muted)]">
                    {Math.round(ritual.item.durationSec / 60)} {t("today.minutes")} · {ritual.reason}
                  </p>
                  <span className="btn btn-primary mt-6">{t("today.begin")}</span>
                </div>
              </Link>
            </section>
          )}

          {/* Check-in */}
          <aside className="surface self-start p-6" aria-labelledby="checkin-h">
            <h2 id="checkin-h" className="t-heading">
              {t("today.checkin.title")}
            </h2>
            <p className="mt-1 text-sm text-[var(--atmo-muted)]">{t("today.checkin.optional")}</p>
            {viewer ? (
              latestMood ? (
                <div className="mt-5 text-sm">
                  <p>
                    You noted <strong className="font-semibold">mood {latestMood.mood}/5</strong>
                    {latestMood.energy ? (
                      <>
                        {" "}
                        and <strong className="font-semibold">energy {latestMood.energy}/5</strong>
                      </>
                    ) : null}{" "}
                    at {new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: time.timeZone }).format(latestMood.createdAt)}.
                  </p>
                  {latestMood.mood <= 2 && (
                    <p className="mt-3 text-[var(--atmo-muted)]">
                      Today&apos;s suggestions lean gentle. If things feel heavy for more than a few days, talking to someone can help —{" "}
                      <Link href="/experts?kind=REGULATED_CLINICAL" className="underline">
                        find a qualified professional
                      </Link>{" "}
                      or call Tele-MANAS on 14416 (free, 24×7).
                    </p>
                  )}
                  <Link href="/you/insights" className="mt-4 inline-block text-[var(--atmo-muted)] underline underline-offset-4">
                    See your check-ins
                  </Link>
                </div>
              ) : (
                <CheckIn labels={{ mood: t("today.checkin.mood"), energy: t("today.checkin.energy"), save: t("today.checkin.save") }} />
              )
            ) : (
              <p className="mt-5 text-sm">
                <Link href="/sign-in?callbackUrl=/today" className="underline underline-offset-4">
                  Sign in
                </Link>{" "}
                to keep private check-ins and see how your days change over time.
              </p>
            )}
          </aside>
        </div>

        {/* Continue */}
        {(nextDay || courseEnrollment || upcoming.length > 0 || registrations.length > 0) && (
          <Section title={t("today.continue")}>
            <ul className="grid gap-3 md:grid-cols-2">
              {enrollment && nextDay && (
                <li>
                  <Link href={`/journeys/${enrollment.journey.slug}`} className="surface group flex items-center gap-5 p-5 hover:border-[var(--atmo-accent)]">
                    <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-full border hairline font-display">
                      <span className="text-[0.6rem] uppercase tracking-widest text-[var(--atmo-muted)]">Day</span>
                      <span className="-mt-1 text-xl">{nextDay.day}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs uppercase tracking-[0.14em] text-[var(--atmo-muted)]">{enrollment.journey.title}</span>
                      <span className="block truncate font-display text-lg">{nextDay.title}</span>
                    </span>
                    <IconArrow size={18} />
                  </Link>
                </li>
              )}
              {courseEnrollment && (
                <li>
                  <Link href={`/academy/${courseEnrollment.course.slug}`} className="surface flex items-center gap-5 p-5 hover:border-[var(--atmo-accent)]">
                    <IconJournal size={26} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs uppercase tracking-[0.14em] text-[var(--atmo-muted)]">Course</span>
                      <span className="block truncate font-display text-lg">{courseEnrollment.course.title}</span>
                    </span>
                    <IconArrow size={18} />
                  </Link>
                </li>
              )}
              {upcoming.map((b) => (
                <li key={b.id}>
                  <Link href={`/bookings/${b.id}`} className="surface flex items-center gap-5 p-5 hover:border-[var(--atmo-accent)]">
                    <IconCalendar size={26} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs uppercase tracking-[0.14em] text-[var(--atmo-muted)]">
                        {new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: time.timeZone }).format(b.startsAt)}
                      </span>
                      <span className="block truncate font-display text-lg">
                        {b.service.title} · {b.expert.displayName}
                      </span>
                    </span>
                    <IconArrow size={18} />
                  </Link>
                </li>
              ))}
              {registrations.map((r) => (
                <li key={r.id}>
                  <Link href={`/experiences/${r.event.slug}`} className="surface flex items-center gap-5 p-5 hover:border-[var(--atmo-accent)]">
                    <IconCalendar size={26} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs uppercase tracking-[0.14em] text-[var(--atmo-muted)]">
                        {new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: time.timeZone }).format(r.event.startsAt)}
                      </span>
                      <span className="block truncate font-display text-lg">{r.event.title}</span>
                    </span>
                    <IconArrow size={18} />
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {/* Chosen for you */}
        <Section title={t("today.forYou")} href="/sanctuary" linkLabel="All practices">
          <ul className="snap-row scrollbar-none md:!grid md:grid-cols-4 md:overflow-visible">
            {more.map((s) => (
              <li key={s.item.id}>
                <PracticeTile href={`/practice/${s.item.slug}`} title={s.item.title} minutes={Math.round(s.item.durationSec / 60)} kind={s.item.kind} atmosphere={s.item.atmosphere} premium={s.item.premium} compact />
                <p className="mt-1 px-1 text-xs text-[var(--atmo-muted)]">{s.reason}</p>
              </li>
            ))}
          </ul>
        </Section>

        <div className="mt-14 grid gap-6 md:grid-cols-2">
          {/* Reflection */}
          <section className="surface relative overflow-hidden p-7" aria-labelledby="reflect-h">
            <p id="reflect-h" className="t-eyebrow">
              {t("today.reflect")}
            </p>
            <p className="mt-4 font-display text-[1.6rem] leading-snug">“{reflectionPrompt(time.part, seed)}”</p>
            <Link href={`/journal/new?kind=REFLECTION&prompt=${encodeURIComponent(reflectionPrompt(time.part, seed))}`} className="btn btn-outline btn-sm mt-6">
              Write in your journal
            </Link>
            <WaterLines className="pointer-events-none absolute -bottom-2 right-0 h-10 w-48 text-[var(--atmo-accent)] opacity-60" />
          </section>

          {/* Read */}
          {article && (
            <section className="surface p-7" aria-labelledby="read-h">
              <p id="read-h" className="t-eyebrow">
                From Temple Studios
              </p>
              <Link href={`/studios/${article.slug}`} className="group mt-4 block">
                <p className="font-display text-[1.6rem] leading-snug group-hover:underline group-hover:decoration-[var(--brass)] group-hover:underline-offset-4">{article.title}</p>
                <p className="mt-3 text-[0.95rem] text-[var(--atmo-muted)]">{article.summary}</p>
              </Link>
            </section>
          )}
        </div>

        {experts.length > 0 && (
          <Section title="People who can help" href="/experts" linkLabel="All experts">
            <ul className="grid gap-3 md:grid-cols-3">
              {experts.map((e) => (
                <li key={e.id}>
                  <Link href={`/experts/${e.slug}`} className="surface block p-5 hover:border-[var(--atmo-accent)]">
                    <p className="font-display text-lg">{e.displayName}</p>
                    <p className="text-sm text-[var(--atmo-muted)]">{e.profession}</p>
                    {e.isDemo && <p className="mt-2 text-xs text-[var(--brass-text)]">Demonstration profile</p>}
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {viewer && favoritesCount > 0 && (
          <p className="mt-12 text-sm text-[var(--atmo-muted)]">
            You have {favoritesCount} saved {favoritesCount === 1 ? "item" : "items"}.{" "}
            <Link href="/you/saved" className="underline underline-offset-4">
              Open your collection
            </Link>
          </p>
        )}
      </Container>
    </div>
  );
}
