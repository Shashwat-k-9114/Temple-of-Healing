import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { hasEntitlement } from "@/lib/commerce/entitlements";
import { Container, Notice } from "@/components/ui/kit";
import { IconCheck } from "@/components/ui/icons";
import { JourneyControls, DayCompleteForm } from "./journey-controls";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ day?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const j = await prisma.journey.findUnique({ where: { slug } });
  return j ? { title: j.title, description: j.subtitle } : {};
}

export default async function JourneyPage({ params, searchParams }: Props) {
  const [{ slug }, { day: dayParam }] = await Promise.all([params, searchParams]);
  const journey = await prisma.journey.findUnique({
    where: { slug },
    include: { days: { orderBy: { day: "asc" }, include: { practice: { select: { slug: true, title: true, durationSec: true } } } } },
  });
  if (!journey || !journey.published) notFound();
  const viewer = await getViewer();
  const [enrollment, entitled] = await Promise.all([
    viewer ? prisma.journeyEnrollment.findUnique({ where: { userId_journeyId: { userId: viewer.id, journeyId: journey.id } }, include: { completions: true } }) : null,
    journey.premium ? hasEntitlement(viewer?.id, "premium_journeys") : Promise.resolve(true),
  ]);
  const done = new Set(enrollment?.completions.map((c) => c.dayId) ?? []);
  const nextDay = journey.days.find((d) => !done.has(d.id)) ?? journey.days[journey.days.length - 1];
  const selected = journey.days.find((d) => String(d.day) === dayParam) ?? nextDay;
  const selectedCompletion = enrollment?.completions.find((c) => c.dayId === selected.id);

  return (
    <Container className="pb-16 pt-10 md:pt-16">
      <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <Link href="/journeys" className="t-eyebrow hover:underline">
            Temple Journeys · {journey.days.length} days
          </Link>
          <h1 className="t-display mt-3">{journey.title}</h1>
          <p className="t-lede mt-4">{journey.subtitle}</p>
          <p className="mt-5 max-w-xl leading-relaxed text-[var(--atmo-muted)]">{journey.description}</p>
          <p className="mt-3 text-xs text-[var(--atmo-muted)]">By {journey.authorName}</p>

          <div className="mt-8">
            {!viewer ? (
              <Link href={`/sign-in?callbackUrl=/journeys/${journey.slug}`} className="btn btn-primary">
                Sign in to begin
              </Link>
            ) : !entitled ? (
              <div className="flex flex-wrap items-center gap-3">
                <Link href="/membership" className="btn btn-primary">
                  Part of Temple Plus
                </Link>
                <span className="text-sm text-[var(--atmo-muted)]">You can read every day&apos;s teaching below.</span>
              </div>
            ) : (
              <JourneyControls journeyId={journey.id} enrolled={Boolean(enrollment)} paused={Boolean(enrollment?.pausedAt)} completed={Boolean(enrollment?.completedAt)} />
            )}
          </div>

          {enrollment && (
            <div className="mt-8">
              <p className="text-sm text-[var(--atmo-muted)]">
                {done.size} of {journey.days.length} days · {enrollment.completedAt ? "completed" : enrollment.pausedAt ? "paused — it will wait" : "in progress"}
              </p>
              <div className="mt-2 flex gap-1" aria-hidden="true">
                {journey.days.map((d) => (
                  <span key={d.id} className={`h-1.5 flex-1 rounded-full ${done.has(d.id) ? "bg-[var(--forest)]" : "bg-[var(--line-strong)]"}`} />
                ))}
              </div>
            </div>
          )}

          <nav aria-label="Days" className="mt-10">
            <ol className="grid grid-cols-7 gap-2">
              {journey.days.map((d) => (
                <li key={d.id}>
                  <Link
                    href={`/journeys/${journey.slug}?day=${d.day}`}
                    aria-current={d.id === selected.id ? "true" : undefined}
                    aria-label={`Day ${d.day}: ${d.title}${done.has(d.id) ? " (done)" : ""}`}
                    className={`flex aspect-square items-center justify-center rounded-full border text-sm tabular-nums transition-colors ${d.id === selected.id ? "border-[var(--forest)] bg-[var(--forest)] text-[var(--ivory-50)]" : done.has(d.id) ? "border-[var(--forest)] text-[var(--forest)]" : "hairline text-[var(--atmo-muted)] hover:border-[var(--atmo-accent)]"}`}
                  >
                    {done.has(d.id) && d.id !== selected.id ? <IconCheck size={16} /> : d.day}
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
        </div>

        <article className="surface self-start p-7 md:p-10" aria-labelledby="day-h">
          <p className="t-eyebrow">Day {selected.day}</p>
          <h2 id="day-h" className="t-title mt-3">
            {selected.title}
          </h2>
          <p className="prose-temple mt-6">{selected.teaching}</p>

          {selected.practice && (
            <Link
              href={`/practice/${selected.practice.slug}${enrollment ? `?journeyDay=${selected.id}` : ""}`}
              className="mt-6 flex items-center justify-between gap-4 rounded-[var(--radius-md)] border hairline px-5 py-4 hover:border-[var(--atmo-accent)]"
            >
              <span>
                <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--atmo-muted)]">Today&apos;s practice · {Math.round(selected.practice.durationSec / 60) || 1} min</span>
                <span className="mt-1 block font-display text-xl">{selected.practice.title}</span>
              </span>
              <span className="btn btn-primary btn-sm">Begin</span>
            </Link>
          )}

          <div className="mt-8 border-t hairline pt-6">
            <p className="label">Reflection</p>
            <p className="font-display text-xl italic">{selected.reflectionPrompt}</p>
            {enrollment && entitled ? (
              <DayCompleteForm dayId={selected.id} initialReflection={selectedCompletion?.reflection ?? ""} done={done.has(selected.id)} />
            ) : (
              <p className="mt-4 text-sm text-[var(--atmo-muted)]">Join the journey to keep your reflections privately alongside each day.</p>
            )}
          </div>
          {journey.theme === "rest" && (
            <div className="mt-8">
              <Notice tone="caution">This journey supports healthy routines; it does not treat sleep disorders. If sleep problems persist for weeks, please speak to a doctor.</Notice>
            </div>
          )}
        </article>
      </div>
    </Container>
  );
}
