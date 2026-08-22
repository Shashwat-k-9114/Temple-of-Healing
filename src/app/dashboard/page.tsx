import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PathList } from "@/components/path-list";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const session = await auth();
  if (!session) return null; // proxy.ts already redirects unauthenticated requests

  const [pathItems, journalEntries, inProgressIntake] = await Promise.all([
    prisma.pathItem.findMany({
      where: { userId: session.user.id },
      orderBy: { order: "asc" },
      include: { technique: { select: { id: true, slug: true, name: true } } },
    }),
    prisma.journalEntry.findMany({
      where: { userId: session.user.id },
      orderBy: { entryDate: "desc" },
      take: 5,
      include: { techniques: { include: { technique: { select: { name: true } } } } },
    }),
    prisma.guidedIntake.findFirst({ where: { userId: session.user.id, status: "IN_PROGRESS" } }),
  ]);

  const listItems = pathItems.map((p) => ({
    techniqueId: p.techniqueId,
    slug: p.technique.slug,
    name: p.technique.name,
    status: p.status,
    intention: p.intention,
  }));

  const statusCounts = pathItems.reduce(
    (acc, p) => {
      acc[p.status] = (acc[p.status] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass-600">Your dashboard</p>
      <h1 className="mt-2 font-display text-3xl text-ink-900">Welcome back{session.user.name ? `, ${session.user.name}` : ""}</h1>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {(["PLANNED", "TRIED", "PAUSED", "COMPLETED"] as const).map((status) => (
          <div key={status} className="rounded-lg border border-[var(--color-line)] bg-parchment-50 p-4 text-center">
            <p className="font-display text-2xl text-ink-900">{statusCounts[status] ?? 0}</p>
            <p className="mt-1 font-mono text-xs uppercase tracking-wide text-ink-400">{status.toLowerCase()}</p>
          </div>
        ))}
      </div>

      {inProgressIntake && (
        <div className="mt-6 flex items-center justify-between rounded-lg border border-teal-500/30 bg-teal-500/5 p-4">
          <p className="text-sm text-teal-700">You have a guided discovery in progress.</p>
          <Link href={`/guided?resume=${inProgressIntake.id}`} className="text-sm font-medium text-teal-700 underline">
            Resume
          </Link>
        </div>
      )}

      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl text-ink-900">Your saved path</h2>
          <Link href="/guided" className="text-sm font-medium text-teal-600 hover:underline">
            Run guided discovery again
          </Link>
        </div>
        <div className="mt-4">
          <PathList items={listItems} />
        </div>
      </section>

      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl text-ink-900">Recent journal entries</h2>
          <Link href="/journal" className="text-sm font-medium text-teal-600 hover:underline">
            View all
          </Link>
        </div>
        {journalEntries.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-[var(--color-line)] p-8 text-center">
            <p className="text-ink-500">No journal entries yet.</p>
            <Link href="/journal/new" className="mt-2 inline-block text-sm font-medium text-teal-600 hover:underline">
              Log your first experience →
            </Link>
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {journalEntries.map((entry) => (
              <li key={entry.id}>
                <Link
                  href={`/journal/${entry.id}`}
                  className="flex items-center justify-between rounded-lg border border-[var(--color-line)] bg-parchment-50 p-4 hover:border-brass-500"
                >
                  <span className="text-ink-700">{entry.techniques.map((t) => t.technique.name).join(", ") || "General entry"}</span>
                  <span className="text-sm text-ink-400">{entry.entryDate.toLocaleDateString()}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
