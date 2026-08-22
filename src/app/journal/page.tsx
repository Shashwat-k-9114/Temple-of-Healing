import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Journal" };

export default async function JournalPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await auth();
  if (!session) return null;

  const { q } = await searchParams;

  const entries = await prisma.journalEntry.findMany({
    where: {
      userId: session.user.id,
      ...(q
        ? {
            OR: [
              { notes: { contains: q, mode: "insensitive" } },
              { intention: { contains: q, mode: "insensitive" } },
              { setting: { contains: q, mode: "insensitive" } },
              { techniques: { some: { technique: { name: { contains: q, mode: "insensitive" } } } } },
            ],
          }
        : {}),
    },
    orderBy: { entryDate: "desc" },
    include: { techniques: { include: { technique: { select: { name: true } } } } },
  });

  const grouped = new Map<string, typeof entries>();
  for (const entry of entries) {
    const key = entry.entryDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    grouped.set(key, [...(grouped.get(key) ?? []), entry]);
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass-600">Private &amp; account-backed</p>
          <h1 className="mt-2 font-display text-3xl text-ink-900">Experience journal</h1>
        </div>
        <div className="flex gap-3">
          <a
            href="/api/journal/export"
            className="rounded-md border border-ink-500/30 px-4 py-2 text-sm font-medium text-ink-700 hover:border-ink-500"
          >
            Export as JSON
          </a>
          <Link
            href="/journal/new"
            className="rounded-md bg-brass-500 px-4 py-2 text-sm font-semibold text-parchment-50 hover:bg-brass-600"
          >
            New entry
          </Link>
        </div>
      </div>

      <form className="mt-6" action="/journal">
        <input
          type="search"
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search notes, intentions, or technique names…"
          className="w-full max-w-md rounded-md border border-[var(--color-line)] bg-parchment-50 px-4 py-2 text-sm"
        />
      </form>

      {entries.length === 0 ? (
        <div className="mt-10 rounded-lg border border-dashed border-[var(--color-line)] p-10 text-center">
          <p className="text-ink-500">{q ? "No entries match that search." : "No journal entries yet."}</p>
          {!q && (
            <Link href="/journal/new" className="mt-2 inline-block text-sm font-medium text-teal-600 hover:underline">
              Log your first experience →
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {[...grouped.entries()].map(([month, monthEntries]) => (
            <div key={month}>
              <h2 className="font-mono text-xs uppercase tracking-wide text-ink-400">{month}</h2>
              <ul className="mt-3 space-y-2">
                {monthEntries.map((entry) => (
                  <li key={entry.id}>
                    <Link
                      href={`/journal/${entry.id}`}
                      className="flex items-center justify-between rounded-lg border border-[var(--color-line)] bg-parchment-50 p-4 hover:border-brass-500"
                    >
                      <div>
                        <p className="font-medium text-ink-900">
                          {entry.techniques.map((t) => t.technique.name).join(", ") || "General entry"}
                        </p>
                        {entry.intention && <p className="mt-0.5 line-clamp-1 text-sm text-ink-400">{entry.intention}</p>}
                      </div>
                      <span className="shrink-0 text-sm text-ink-400">{entry.entryDate.toLocaleDateString()}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
