import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Container, EmptyState, Stat } from "@/components/ui/kit";
import { daysAgo } from "@/lib/clock";

export const metadata: Metadata = { title: "Journal summaries" };

const MOOD = ["", "Heavy", "Low", "Steady", "Light", "Bright"];

/**
 * Summaries are computed only from what the person recorded — counts,
 * averages and their own words. No diagnoses, scores or inferred states.
 */
export default async function JournalInsightsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const session = await auth();
  if (!session) return null;
  const { range } = await searchParams;
  const days = range === "week" ? 7 : 30;
  const since = daysAgo(days);
  const userId = session.user.id;

  const [entries, checkIns, sessions] = await Promise.all([
    prisma.journalEntry.findMany({ where: { userId, entryDate: { gte: since } }, orderBy: { entryDate: "asc" } }),
    prisma.moodCheckIn.findMany({ where: { userId, createdAt: { gte: since } }, orderBy: { createdAt: "asc" } }),
    prisma.practiceSession.findMany({ where: { userId, startedAt: { gte: since } }, include: { practice: { select: { title: true, kind: true } } } }),
  ]);

  const moods = [...entries.filter((e) => e.mood).map((e) => ({ at: e.entryDate, v: e.mood! })), ...checkIns.map((c) => ({ at: c.createdAt, v: c.mood }))].sort((a, b) => a.at.getTime() - b.at.getTime());
  const avg = moods.length ? moods.reduce((a, m) => a + m.v, 0) / moods.length : null;
  const tagCounts = new Map<string, number>();
  entries.forEach((e) => e.tags.forEach((t) => tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1)));
  const topTags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const completed = sessions.filter((s) => s.completedAt);
  const minutes = Math.round(sessions.reduce((a, s) => a + s.secondsPracticed, 0) / 60);
  const rated = sessions.filter((s) => s.helpfulness);
  const helpful = rated.length ? rated.reduce((a, s) => a + (s.helpfulness ?? 0), 0) / rated.length : null;
  const practiceCounts = new Map<string, number>();
  completed.forEach((s) => practiceCounts.set(s.practice.title, (practiceCounts.get(s.practice.title) ?? 0) + 1));
  const topPractices = [...practiceCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const gratitude = entries.filter((e) => e.kind === "GRATITUDE");

  return (
    <Container width="narrow" className="pb-24 pt-10 md:pt-16">
      <Link href="/journal" className="t-eyebrow hover:underline">
        Journal
      </Link>
      <h1 className="t-title mt-3">Your {days === 7 ? "week" : "month"}, in your own words</h1>
      <p className="mt-2 max-w-2xl text-[var(--atmo-muted)]">Built only from what you recorded. We don&apos;t score you, diagnose anything, or guess how you feel.</p>
      <div role="group" aria-label="Range" className="mt-6 inline-flex rounded-full border hairline p-1 text-sm">
        {[
          ["week", "7 days"],
          ["month", "30 days"],
        ].map(([v, l]) => (
          <Link key={v} href={`/journal/insights?range=${v}`} aria-current={(v === "week") === (days === 7) ? "page" : undefined} className={`rounded-full px-3 py-1.5 ${(v === "week") === (days === 7) ? "bg-[var(--forest)] text-[var(--ivory-50)]" : "text-[var(--atmo-muted)]"}`}>
            {l}
          </Link>
        ))}
      </div>

      {entries.length + checkIns.length + sessions.length === 0 ? (
        <div className="mt-10">
          <EmptyState title="Nothing recorded in this period yet." body="Journal entries, check-ins and practices will appear here as you add them." action={<Link href="/today" className="btn btn-primary">Go to Today</Link>} />
        </div>
      ) : (
        <>
          <div className="mt-10 grid gap-3 sm:grid-cols-4">
            <Stat label="Entries" value={entries.length} />
            <Stat label="Practices completed" value={completed.length} />
            <Stat label="Minutes practised" value={minutes} />
            <Stat label="Average mood you noted" value={avg ? MOOD[Math.round(avg)] : "—"} hint={avg ? `${avg.toFixed(1)} of 5 · ${moods.length} notes` : "No mood notes"} />
          </div>

          {moods.length > 1 && (
            <section className="mt-12" aria-labelledby="mood-h">
              <h2 id="mood-h" className="t-heading">
                Mood you noted
              </h2>
              <svg viewBox={`0 0 ${Math.max(100, moods.length * 20)} 60`} className="mt-4 h-32 w-full" role="img" aria-label={`Mood notes over the period: ${moods.map((m) => m.v).join(", ")}`}>
                {[1, 2, 3, 4, 5].map((l) => (
                  <line key={l} x1="0" x2={Math.max(100, moods.length * 20)} y1={60 - l * 10} y2={60 - l * 10} stroke="var(--line)" strokeWidth="0.5" />
                ))}
                <polyline fill="none" stroke="var(--forest)" strokeWidth="1.5" points={moods.map((m, i) => `${10 + i * 20},${60 - m.v * 10}`).join(" ")} />
                {moods.map((m, i) => (
                  <circle key={i} cx={10 + i * 20} cy={60 - m.v * 10} r="2.2" fill="var(--forest)" />
                ))}
              </svg>
            </section>
          )}

          <div className="mt-12 grid gap-10 md:grid-cols-2">
            <section>
              <h2 className="t-heading">What you wrote about</h2>
              {topTags.length ? (
                <ul className="mt-4 space-y-2">
                  {topTags.map(([t, n]) => (
                    <li key={t} className="flex justify-between border-b hairline pb-2">
                      <Link href={`/journal?tag=${encodeURIComponent(t)}`} className="hover:underline">
                        #{t}
                      </Link>
                      <span className="text-[var(--atmo-muted)]">{n}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-[var(--atmo-muted)]">Add tags to entries to see themes here.</p>
              )}
            </section>
            <section>
              <h2 className="t-heading">Practices you returned to</h2>
              {topPractices.length ? (
                <ul className="mt-4 space-y-2">
                  {topPractices.map(([t, n]) => (
                    <li key={t} className="flex justify-between border-b hairline pb-2">
                      <span>{t}</span>
                      <span className="text-[var(--atmo-muted)]">{n}×</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-[var(--atmo-muted)]">No completed practices yet in this period.</p>
              )}
              {helpful && <p className="mt-4 text-sm text-[var(--atmo-muted)]">You rated practices {helpful.toFixed(1)} of 5 for helpfulness on average ({rated.length} ratings).</p>}
            </section>
          </div>

          {gratitude.length > 0 && (
            <section className="mt-12">
              <h2 className="t-heading">From your gratitude entries</h2>
              <ul className="mt-4 space-y-4">
                {gratitude.slice(-3).map((g) => (
                  <li key={g.id} className="border-l-2 border-[var(--brass)] pl-4 font-display text-lg italic">
                    {(g.body ?? "").split("\n").find((l) => l.trim())?.replace(/^[-*\d.\s]+/, "").slice(0, 200)}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </Container>
  );
}
