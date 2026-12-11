import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { Container, PageHeader } from "@/components/ui/kit";
import { IconArrow } from "@/components/ui/icons";

export const metadata: Metadata = { title: "Journeys", description: "Seven to twenty-one day wellbeing programmes that wait for you." };
export const dynamic = "force-dynamic";

const THEME_ART: Record<string, string> = { stillness: "◯", rest: "☾", stress: "≈", gratitude: "✦", intention: "↑", home: "⌂", awareness: "◎", habits: "∴" };

export default async function JourneysPage() {
  const viewer = await getViewer();
  const [journeys, enrollments] = await Promise.all([
    prisma.journey.findMany({ where: { published: true }, orderBy: { order: "asc" }, include: { _count: { select: { days: true } } } }),
    viewer ? prisma.journeyEnrollment.findMany({ where: { userId: viewer.id }, include: { _count: { select: { completions: true } } } }) : [],
  ]);
  const byJourney = new Map(enrollments.map((e) => [e.journeyId, e]));
  return (
    <Container className="pb-10 pt-10 md:pt-16">
      <PageHeader eyebrow="Temple Journeys" title="Programmes that wait for you." lede="Each day pairs a short teaching, a practice and a question. Pause whenever life asks you to — there are no streaks to break." />
      <ol className="mt-14 divide-y hairline border-y hairline">
        {journeys.map((j) => {
          const e = byJourney.get(j.id);
          const pct = e ? Math.round((e._count.completions / j._count.days) * 100) : 0;
          return (
            <li key={j.id}>
              <Link href={`/journeys/${j.slug}`} className="group grid grid-cols-[3.5rem_1fr_auto] items-center gap-5 py-7 md:grid-cols-[5rem_1fr_12rem_auto]">
                <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-full border hairline font-display text-2xl text-[var(--brass-text)] md:h-16 md:w-16">
                  {THEME_ART[j.theme] ?? "◯"}
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--atmo-muted)]">
                    {j._count.days} days {j.premium && <span className="text-[var(--brass-text)]">· Plus</span>}
                  </span>
                  <span className="mt-1 block font-display text-2xl leading-tight group-hover:underline group-hover:decoration-[var(--brass)] group-hover:underline-offset-4">{j.title}</span>
                  <span className="mt-1 block text-[0.95rem] text-[var(--atmo-muted)]">{j.subtitle}</span>
                </span>
                <span className="hidden text-sm text-[var(--atmo-muted)] md:block">
                  {e ? (
                    e.completedAt ? (
                      "Completed"
                    ) : (
                      <>
                        <span className="block">{e.pausedAt ? "Paused" : "In progress"} · {e._count.completions} of {j._count.days}</span>
                        <span className="mt-2 block h-[3px] rounded-full bg-[var(--line-strong)]">
                          <span className="block h-full rounded-full bg-[var(--forest)]" style={{ width: `${pct}%` }} />
                        </span>
                      </>
                    )
                  ) : null}
                </span>
                <IconArrow size={18} className="text-[var(--atmo-muted)] transition-transform group-hover:translate-x-1" />
              </Link>
            </li>
          );
        })}
      </ol>
    </Container>
  );
}
