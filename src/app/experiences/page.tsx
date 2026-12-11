import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { isEnabled } from "@/lib/platform/flags";
import { formatINR } from "@/lib/commerce/money";
import { Container, DemoBadge, EmptyState, PageHeader } from "@/components/ui/kit";

export const metadata: Metadata = { title: "Temple Experiences", description: "Workshops, group meditation, yoga, masterclasses and retreats." };
export const dynamic = "force-dynamic";

const KINDS: Record<string, string> = { workshop: "Workshop", masterclass: "Masterclass", group_meditation: "Group meditation", yoga: "Yoga", webinar: "Webinar", discussion: "Discussion", retreat: "Retreat" };

export default async function ExperiencesPage({ searchParams }: { searchParams: Promise<{ kind?: string; format?: string }> }) {
  const sp = await searchParams;
  const demoOn = await isEnabled("demo_content");
  const events = await prisma.event.findMany({
    where: { status: "PUBLISHED", endsAt: { gte: new Date() }, ...(sp.kind && KINDS[sp.kind] ? { kind: sp.kind } : {}), ...(sp.format ? { format: sp.format as never } : {}), ...(demoOn ? {} : { NOT: { slug: { startsWith: "demo-" } } }) },
    orderBy: { startsAt: "asc" },
    include: { _count: { select: { registrations: { where: { status: { in: ["CONFIRMED", "PENDING_PAYMENT", "ATTENDED"] } } } } } },
  });
  return (
    <Container className="pb-24 pt-10 md:pt-16">
      <PageHeader eyebrow="Temple Experiences" title="Gather, practise, learn — together." lede="Online and in-person workshops, group sittings and retreats hosted by verified experts.">
        <Link href="/experiences/registered" className="btn btn-outline btn-sm">My registrations</Link>
      </PageHeader>
      <div className="scrollbar-none mt-8 flex gap-2 overflow-x-auto">
        <Link href="/experiences" className="chip shrink-0" aria-pressed={!sp.kind}>All</Link>
        {Object.entries(KINDS).map(([k, l]) => <Link key={k} href={`/experiences?kind=${k}`} className="chip shrink-0" aria-pressed={sp.kind === k}>{l}</Link>)}
      </div>
      {events.length === 0 ? <div className="mt-10"><EmptyState title="No upcoming experiences match." /></div> : (
        <ol className="mt-10 divide-y hairline border-y hairline">
          {events.map((e) => {
            const left = Math.max(0, e.capacity - e._count.registrations);
            const d = e.startsAt;
            return (
              <li key={e.id}>
                <Link href={`/experiences/${e.slug}`} className="group grid grid-cols-[4.5rem_1fr] gap-5 py-6 md:grid-cols-[5.5rem_1fr_auto]">
                  <span className="text-center">
                    <span className="block text-xs uppercase tracking-[0.14em] text-[var(--atmo-muted)]">{d.toLocaleDateString("en-IN", { month: "short", timeZone: "Asia/Kolkata" })}</span>
                    <span className="block font-display text-4xl leading-none">{d.toLocaleDateString("en-IN", { day: "numeric", timeZone: "Asia/Kolkata" })}</span>
                    <span className="block text-xs text-[var(--atmo-muted)]">{d.toLocaleDateString("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" })}</span>
                  </span>
                  <span>
                    <span className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--atmo-muted)]">{KINDS[e.kind] ?? e.kind} · {e.format.toLowerCase().replace("_", " ")}{e.city ? ` · ${e.city}` : ""} {e.slug.startsWith("demo-") && <DemoBadge />}</span>
                    <span className="mt-1 block font-display text-2xl leading-tight group-hover:underline group-hover:decoration-[var(--brass)] group-hover:underline-offset-4">{e.title}</span>
                    <span className="mt-1 block text-[0.95rem] text-[var(--atmo-muted)]">{e.summary}</span>
                  </span>
                  <span className="col-start-2 text-sm md:col-start-3 md:text-right">
                    <span className="block font-medium">{formatINR(e.pricePaise, { free: "Free" })}</span>
                    <span className="text-[var(--atmo-muted)]">{left === 0 ? "Waitlist open" : `${left} ${left === 1 ? "place" : "places"} left`}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </Container>
  );
}
