import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { releaseScheduledContent } from "@/lib/actions/content";
import { IMPRINT_META, TYPE_LABEL } from "@/lib/content/studios";
import { Container, EmptyState, PageHeader } from "@/components/ui/kit";
import { WaterLines } from "@/components/art/motifs";

export const metadata: Metadata = { title: "Temple Studios", description: "Editorial writing, talks, audio and visual guides from Temple of Healing and verified experts." };
export const dynamic = "force-dynamic";

export default async function StudiosPage({ searchParams }: { searchParams: Promise<{ type?: string; topic?: string; imprint?: string; q?: string }> }) {
  const sp = await searchParams;
  await releaseScheduledContent();
  const where: Prisma.ContentItemWhereInput = {
    status: "PUBLISHED",
    ...(sp.type && TYPE_LABEL[sp.type] ? { type: sp.type as never } : {}),
    ...(sp.topic ? { topics: { has: sp.topic } } : {}),
    ...(sp.imprint && IMPRINT_META[sp.imprint] ? { imprint: sp.imprint } : {}),
    ...(sp.q ? { OR: [{ title: { contains: sp.q, mode: "insensitive" } }, { summary: { contains: sp.q, mode: "insensitive" } }] } : {}),
  };
  const [items, allTopics] = await Promise.all([
    prisma.contentItem.findMany({ where, orderBy: { publishAt: "desc" }, include: { expert: { select: { displayName: true, slug: true, isDemo: true } } } }),
    prisma.contentItem.findMany({ where: { status: "PUBLISHED" }, select: { topics: true } }),
  ]);
  const topics = Array.from(new Set(allTopics.flatMap((t) => t.topics))).sort();
  const [lead, ...rest] = items;
  const filtered = Boolean(sp.type || sp.topic || sp.imprint || sp.q);
  const byImprint = new Map<string, typeof items>();
  rest.forEach((i) => byImprint.set(i.imprint, [...(byImprint.get(i.imprint) ?? []), i]));

  return (
    <Container className="pb-24 pt-10 md:pt-16">
      <PageHeader eyebrow="Temple Studios" title="Read, watch and listen — slowly." lede="Editorial writing and media from Temple of Healing and verified experts. Every piece is reviewed before publication and connected to practices you can try." />
      <form action="/studios" className="mt-8 flex flex-wrap gap-2">
        <label htmlFor="studio-q" className="sr-only">Search Studios</label>
        <input id="studio-q" name="q" defaultValue={sp.q ?? ""} placeholder="Search Studios" className="field max-w-xs" />
        <select name="type" defaultValue={sp.type ?? ""} className="field !w-auto" aria-label="Format">
          <option value="">All formats</option>
          {Object.entries(TYPE_LABEL).map(([k, v]) => (<option key={k} value={k}>{v}</option>))}
        </select>
        <select name="topic" defaultValue={sp.topic ?? ""} className="field !w-auto" aria-label="Topic">
          <option value="">All topics</option>
          {topics.map((t) => (<option key={t} value={t}>{t}</option>))}
        </select>
        <button type="submit" className="btn btn-outline">Filter</button>
        {filtered && <Link href="/studios" className="btn btn-quiet">Clear</Link>}
      </form>

      {items.length === 0 ? (
        <div className="mt-12"><EmptyState title="Nothing here yet." body="New pieces appear once they pass editorial review." /></div>
      ) : (
        <>
          {lead && (
            <Link href={`/studios/${lead.slug}`} className="group mt-12 grid gap-8 border-y hairline py-10 md:grid-cols-[1.2fr_1fr] md:items-center">
              <div>
                <p className="t-eyebrow">{IMPRINT_META[lead.imprint]?.name} · {TYPE_LABEL[lead.type]}</p>
                <h2 className="t-title mt-3 group-hover:underline group-hover:decoration-[var(--brass)] group-hover:decoration-1 group-hover:underline-offset-8">{lead.title}</h2>
                <p className="t-lede mt-4">{lead.summary}</p>
              </div>
              <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--radius-lg)] bg-[var(--forest)] text-[var(--brass)]">
                {lead.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={lead.thumbnailUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center p-8">
                    <p className="text-center font-display text-3xl italic text-[#efe9dd]">{lead.title.split(" ").slice(0, 4).join(" ")}…</p>
                    <WaterLines className="mt-6 h-8 w-48" />
                  </div>
                )}
              </div>
            </Link>
          )}
          {filtered ? (
            <ul className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{rest.map((i) => <Card key={i.id} i={i} />)}</ul>
          ) : (
            [...byImprint.entries()].map(([imprint, list]) => (
              <section key={imprint} className="mt-14">
                <div className="flex items-end justify-between gap-4 border-b hairline pb-3">
                  <div>
                    <h2 className="t-heading">{IMPRINT_META[imprint]?.name ?? imprint}</h2>
                    <p className="text-sm text-[var(--atmo-muted)]">{IMPRINT_META[imprint]?.description}</p>
                  </div>
                  <Link href={`/studios?imprint=${imprint}`} className="text-sm underline">All</Link>
                </div>
                <ul className="mt-6 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{list.slice(0, 6).map((i) => <Card key={i.id} i={i} />)}</ul>
              </section>
            ))
          )}
          <section className="mt-16 rounded-[var(--radius-lg)] border border-dashed hairline p-6 text-sm text-[var(--atmo-muted)]">
            <p><strong className="text-[var(--atmo-ink)]">Temple Talks, Temple Audio and Temple Live</strong> will carry interviews, podcasts and recorded sessions with verified experts. Their players, transcripts and chapters are built; the first recordings are in production. We don&apos;t publish media we don&apos;t have the rights to.</p>
          </section>
        </>
      )}
    </Container>
  );
}

function Card({ i }: { i: { slug: string; title: string; summary: string; type: string; premium: boolean; expert: { displayName: string; isDemo: boolean } | null } }) {
  return (
    <li>
      <Link href={`/studios/${i.slug}`} className="group block">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--atmo-muted)]">{TYPE_LABEL[i.type]}{i.premium ? " · Plus" : ""}</p>
        <h3 className="mt-1.5 font-display text-xl leading-snug group-hover:underline group-hover:decoration-[var(--brass)] group-hover:underline-offset-4">{i.title}</h3>
        <p className="mt-2 line-clamp-3 text-[0.95rem] text-[var(--atmo-muted)]">{i.summary}</p>
        {i.expert && <p className="mt-2 text-xs">by {i.expert.displayName}</p>}
      </Link>
    </li>
  );
}
