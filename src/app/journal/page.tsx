import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Container, EmptyState } from "@/components/ui/kit";
import { IconDownload, IconLock } from "@/components/ui/icons";

export const metadata: Metadata = { title: "Journal" };

const KIND_LABEL: Record<string, string> = { EXPERIENCE: "Practice log", REFLECTION: "Reflection", GRATITUDE: "Gratitude", FREE: "Free writing" };
const MOOD = ["", "Heavy", "Low", "Steady", "Light", "Bright"];

interface SP {
  q?: string;
  kind?: string;
  tag?: string;
  collection?: string;
  view?: string;
  month?: string;
}

export default async function JournalPage({ searchParams }: { searchParams: Promise<SP> }) {
  const session = await auth();
  if (!session) return null;
  const sp = await searchParams;
  const { q, kind, tag, collection } = sp;
  const view = sp.view === "calendar" ? "calendar" : "list";

  const where: Prisma.JournalEntryWhereInput = {
    userId: session.user.id,
    ...(kind && KIND_LABEL[kind] ? { kind: kind as never } : {}),
    ...(tag ? { tags: { has: tag } } : {}),
    ...(collection ? { collection: { name: collection } } : {}),
    ...(q
      ? {
          OR: [
            { notes: { contains: q, mode: "insensitive" } },
            { intention: { contains: q, mode: "insensitive" } },
            { setting: { contains: q, mode: "insensitive" } },
            { title: { contains: q, mode: "insensitive" } },
            { body: { contains: q, mode: "insensitive" } },
            { techniques: { some: { technique: { name: { contains: q, mode: "insensitive" } } } } },
          ],
        }
      : {}),
  };

  const [entries, allForTags, collections, profile] = await Promise.all([
    prisma.journalEntry.findMany({ where, orderBy: { entryDate: "desc" }, include: { techniques: { include: { technique: { select: { name: true } } } }, collection: true } }),
    prisma.journalEntry.findMany({ where: { userId: session.user.id }, select: { tags: true } }),
    prisma.journalCollection.findMany({ where: { userId: session.user.id }, orderBy: { name: "asc" } }),
    prisma.userProfile.findUnique({ where: { userId: session.user.id }, select: { aiJournalAccess: true } }),
  ]);
  const tagCounts = new Map<string, number>();
  allForTags.forEach((e) => e.tags.forEach((t) => tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1)));
  const topTags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);

  const grouped = new Map<string, typeof entries>();
  for (const entry of entries) {
    const key = entry.entryDate.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    grouped.set(key, [...(grouped.get(key) ?? []), entry]);
  }
  const link = (patch: Partial<SP>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/journal?${p.toString()}`;
  };

  // Calendar for the selected month
  const monthDate = sp.month ? new Date(`${sp.month}-01T00:00:00Z`) : new Date();
  const y = monthDate.getUTCFullYear();
  const m = monthDate.getUTCMonth();
  const daysIn = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(y, m, 1)).getUTCDay();
  const byDay = new Map<number, typeof entries>();
  entries.filter((e) => e.entryDate.getUTCFullYear() === y && e.entryDate.getUTCMonth() === m).forEach((e) => byDay.set(e.entryDate.getUTCDate(), [...(byDay.get(e.entryDate.getUTCDate()) ?? []), e]));
  const prevMonth = new Date(Date.UTC(y, m - 1, 1)).toISOString().slice(0, 7);
  const nextMonth = new Date(Date.UTC(y, m + 1, 1)).toISOString().slice(0, 7);

  return (
    <Container width="narrow" className="pb-24 pt-10 md:pt-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="t-eyebrow inline-flex items-center gap-2">
            <IconLock size={13} /> Private to you
          </p>
          <h1 className="t-title mt-3">Journal</h1>
          <p className="mt-2 text-sm text-[var(--atmo-muted)]">
            Never shown to anyone else. {profile?.aiJournalAccess ? "Temple Guide may read only the entries you mark as shared." : "Temple Guide cannot read your journal."}{" "}
            <Link href="/you/privacy" className="underline underline-offset-4">
              Privacy controls
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/journal/insights" className="btn btn-outline btn-sm">
            Summaries
          </Link>
          <a href="/api/journal/export" className="btn btn-outline btn-sm">
            <IconDownload size={16} /> Export as JSON
          </a>
          <Link href="/journal/new?kind=REFLECTION" className="btn btn-primary btn-sm">
            New entry
          </Link>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <form action="/journal" className="min-w-[14rem] flex-1">
          {kind && <input type="hidden" name="kind" value={kind} />}
          <label htmlFor="journal-search" className="sr-only">
            Search your journal
          </label>
          <input id="journal-search" type="search" name="q" defaultValue={q ?? ""} placeholder="Search notes, intentions, or technique names…" className="field" />
        </form>
        <div role="group" aria-label="View" className="inline-flex rounded-full border hairline p-1 text-sm">
          {(["list", "calendar"] as const).map((v) => (
            <Link key={v} href={link({ view: v === "list" ? undefined : v })} aria-current={view === v ? "page" : undefined} className={`rounded-full px-3 py-1.5 capitalize ${view === v ? "bg-[var(--forest)] text-[var(--ivory-50)]" : "text-[var(--atmo-muted)]"}`}>
              {v}
            </Link>
          ))}
        </div>
      </div>

      <div className="scrollbar-none mt-4 flex gap-2 overflow-x-auto pb-1">
        <Link href={link({ kind: undefined })} className="chip shrink-0" aria-pressed={!kind}>
          All
        </Link>
        {Object.entries(KIND_LABEL).map(([k, l]) => (
          <Link key={k} href={link({ kind: k })} className="chip shrink-0" aria-pressed={kind === k}>
            {l}
          </Link>
        ))}
        {collections.map((c) => (
          <Link key={c.id} href={link({ collection: collection === c.name ? undefined : c.name })} className="chip shrink-0" aria-pressed={collection === c.name}>
            ▸ {c.name}
          </Link>
        ))}
      </div>
      {topTags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {topTags.map(([t, n]) => (
            <Link key={t} href={link({ tag: tag === t ? undefined : t })} className={`badge ${tag === t ? "!border-[var(--forest)] !text-[var(--forest)]" : ""}`}>
              #{t} <span className="opacity-60">{n}</span>
            </Link>
          ))}
        </div>
      )}

      {view === "calendar" ? (
        <section className="mt-10" aria-label="Calendar">
          <div className="flex items-center justify-between">
            <Link href={link({ month: prevMonth })} className="btn btn-quiet btn-sm" aria-label="Previous month">
              ←
            </Link>
            <h2 className="t-heading">{monthDate.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })}</h2>
            <Link href={link({ month: nextMonth })} className="btn btn-quiet btn-sm" aria-label="Next month">
              →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs text-[var(--atmo-muted)]" aria-hidden="true">
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <ol className="mt-1 grid grid-cols-7 gap-1">
            {Array.from({ length: firstWeekday }, (_, i) => (
              <li key={`b${i}`} aria-hidden="true" />
            ))}
            {Array.from({ length: daysIn }, (_, i) => {
              const day = i + 1;
              const list = byDay.get(day) ?? [];
              return (
                <li key={day} className={`relative aspect-square rounded-[var(--radius-md)] border p-1.5 text-xs ${list.length ? "border-[var(--forest)]" : "hairline"}`}>
                  <span className="tabular-nums">{day}</span>
                  {list.length > 0 && (
                    <Link href={`/journal/${list[0].id}`} className="absolute inset-0 flex items-end justify-center pb-1.5" aria-label={`${list.length} ${list.length === 1 ? "entry" : "entries"} on day ${day}`}>
                      <span className="flex gap-0.5">
                        {list.slice(0, 3).map((e) => (
                          <span key={e.id} className="h-1.5 w-1.5 rounded-full bg-[var(--forest)]" style={{ opacity: e.mood ? 0.4 + e.mood * 0.12 : 0.7 }} />
                        ))}
                      </span>
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ) : entries.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            title={q || kind || tag ? "No entries match." : "Your journal is waiting."}
            body={q || kind || tag ? "Try a different search or filter." : "Write a reflection, note three good things, or log a practice. Only you will ever see it."}
            action={
              !q && (
                <Link href="/journal/new?kind=REFLECTION" className="btn btn-primary">
                  Write your first entry
                </Link>
              )
            }
          />
        </div>
      ) : (
        <div className="mt-10 space-y-10">
          {[...grouped.entries()].map(([month, monthEntries]) => (
            <section key={month}>
              <h2 className="t-eyebrow">{month}</h2>
              <ul className="mt-3 divide-y hairline border-y hairline">
                {monthEntries.map((entry) => {
                  const heading = entry.title || (entry.kind === "EXPERIENCE" ? entry.techniques.map((t) => t.technique.name).join(", ") || "General entry" : KIND_LABEL[entry.kind]);
                  const excerpt = (entry.body ?? entry.intention ?? entry.notes ?? "").replace(/[#*_>-]/g, "").slice(0, 160);
                  return (
                    <li key={entry.id}>
                      <Link href={`/journal/${entry.id}`} className="grid grid-cols-[3.25rem_1fr] gap-4 py-4 hover:bg-[color-mix(in_oklab,var(--atmo-ink)_3%,transparent)]">
                        <span className="text-center">
                          <span className="block font-display text-2xl leading-none">{entry.entryDate.getUTCDate()}</span>
                          <span className="block text-[0.65rem] uppercase tracking-widest text-[var(--atmo-muted)]">{entry.entryDate.toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" })}</span>
                        </span>
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-2 text-xs text-[var(--atmo-muted)]">
                            {KIND_LABEL[entry.kind]}
                            {entry.mood ? <span>· {MOOD[entry.mood]}</span> : null}
                            {entry.aiAccessible && <span className="badge !py-0">shared with Guide</span>}
                            {entry.collection && <span>· {entry.collection.name}</span>}
                          </span>
                          <span className="mt-0.5 block font-display text-lg">{heading}</span>
                          {excerpt && <span className="mt-0.5 line-clamp-1 block text-sm text-[var(--atmo-muted)]">{excerpt}</span>}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Container>
  );
}
