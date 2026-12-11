import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { isEnabled } from "@/lib/platform/flags";
import { Container, EmptyState, EvidenceBadge } from "@/components/ui/kit";

export const metadata: Metadata = { title: "Search" };

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (<section className="mt-10"><h2 className="t-eyebrow">{title}</h2><ul className="mt-3 divide-y hairline border-y hairline">{children}</ul></section>);
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q: raw } = await searchParams;
  const q = (raw ?? "").trim().slice(0, 100);
  const demoOn = await isEnabled("demo_content");
  const contains = { contains: q, mode: "insensitive" as const };
  const [techniques, practices, journeys, content, experts, courses, events] = q
    ? await Promise.all([
        prisma.technique.findMany({ where: { publishState: "PUBLISHED", OR: [{ name: contains }, { overview: contains }, { origin: contains }] }, take: 8 }),
        prisma.practice.findMany({ where: { published: true, OR: [{ title: contains }, { summary: contains }] }, take: 6 }),
        prisma.journey.findMany({ where: { published: true, OR: [{ title: contains }, { subtitle: contains }] }, take: 4 }),
        prisma.contentItem.findMany({ where: { status: "PUBLISHED", OR: [{ title: contains }, { summary: contains }, { topics: { has: q.toLowerCase() } }] }, take: 6 }),
        prisma.expertProfile.findMany({ where: { status: "VERIFIED", ...(demoOn ? {} : { isDemo: false }), OR: [{ displayName: contains }, { profession: contains }, { headline: contains }, { specialisations: { has: q.toLowerCase() } }] }, take: 6 }),
        prisma.course.findMany({ where: { status: "PUBLISHED", OR: [{ title: contains }, { subtitle: contains }] }, take: 4 }),
        prisma.event.findMany({ where: { status: "PUBLISHED", endsAt: { gte: new Date() }, OR: [{ title: contains }, { summary: contains }] }, take: 4 }),
      ])
    : [[], [], [], [], [], [], []];
  const total = techniques.length + practices.length + journeys.length + content.length + experts.length + courses.length + events.length;
  return (
    <Container width="narrow" className="pb-24 pt-10 md:pt-16">
      <h1 className="t-title">Search</h1>
      <form action="/search" className="mt-6"><label htmlFor="q" className="sr-only">Search Temple of Healing</label><input id="q" name="q" type="search" defaultValue={q} autoFocus placeholder="Try “sleep”, “pranayama”, “psychologist”…" className="field" /></form>
      {q && <p className="mt-4 text-sm text-[var(--atmo-muted)]" aria-live="polite">{total} results for “{q}”</p>}
      {q && total === 0 && <div className="mt-8"><EmptyState title="Nothing found." body="Try a broader word, or ask Temple Guide." action={<Link href={`/guide?q=${encodeURIComponent(q)}`} className="btn btn-outline">Ask the Guide</Link>} /></div>}
      {practices.length > 0 && <Group title="Practices">{practices.map((p) => <li key={p.id}><Link href={`/practice/${p.slug}`} className="block py-3 hover:underline">{p.title} <span className="text-sm text-[var(--atmo-muted)]">· {Math.round(p.durationSec / 60) || 1} min</span></Link></li>)}</Group>}
      {techniques.length > 0 && <Group title="Wisdom">{techniques.map((t) => <li key={t.id} className="flex items-center justify-between gap-3 py-3"><Link href={`/library/${t.slug}`} className="hover:underline">{t.name}</Link><EvidenceBadge level={t.evidenceLevel} /></li>)}</Group>}
      {journeys.length > 0 && <Group title="Journeys">{journeys.map((j) => <li key={j.id}><Link href={`/journeys/${j.slug}`} className="block py-3 hover:underline">{j.title}</Link></li>)}</Group>}
      {experts.length > 0 && <Group title="Experts">{experts.map((e) => <li key={e.id}><Link href={`/experts/${e.slug}`} className="block py-3 hover:underline">{e.displayName} <span className="text-sm text-[var(--atmo-muted)]">· {e.profession}{e.isDemo ? " · demo" : ""}</span></Link></li>)}</Group>}
      {content.length > 0 && <Group title="Studios">{content.map((c) => <li key={c.id}><Link href={`/studios/${c.slug}`} className="block py-3 hover:underline">{c.title}</Link></li>)}</Group>}
      {courses.length > 0 && <Group title="Academy">{courses.map((c) => <li key={c.id}><Link href={`/academy/${c.slug}`} className="block py-3 hover:underline">{c.title}</Link></li>)}</Group>}
      {events.length > 0 && <Group title="Experiences">{events.map((e) => <li key={e.id}><Link href={`/experiences/${e.slug}`} className="block py-3 hover:underline">{e.title}</Link></li>)}</Group>}
    </Container>
  );
}
