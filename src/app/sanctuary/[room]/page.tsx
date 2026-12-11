import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { entitlementsFor } from "@/lib/commerce/entitlements";
import { RoomArt, ROOM_PALETTES } from "@/components/art/room-art";
import { Container } from "@/components/ui/kit";
import { IconLock, IconArrow } from "@/components/ui/icons";

interface Props {
  params: Promise<{ room: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { room } = await params;
  const r = await prisma.sanctuaryRoom.findUnique({ where: { slug: room } });
  return r ? { title: r.name, description: r.description } : {};
}

export default async function RoomPage({ params }: Props) {
  const { room } = await params;
  const r = await prisma.sanctuaryRoom.findUnique({
    where: { slug: room },
    include: { practices: { where: { published: true }, orderBy: { order: "asc" } } },
  });
  if (!r || !r.published) notFound();
  const viewer = await getViewer();
  const ents = await entitlementsFor(viewer?.id);
  const dark = ROOM_PALETTES[r.atmosphere]?.dark;
  const others = await prisma.sanctuaryRoom.findMany({ where: { published: true, NOT: { id: r.id } }, orderBy: { order: "asc" }, select: { slug: true, name: true } });

  return (
    <div data-atmosphere={dark ? "evening" : undefined} className={dark ? "bg-[var(--atmo-bg)] text-[var(--atmo-ink)]" : ""}>
      <Container className="grid gap-12 pb-20 pt-10 md:grid-cols-[0.85fr_1.15fr] md:pt-16">
        <div className="md:sticky md:top-24 md:self-start">
          <RoomArt atmosphere={r.atmosphere} className="mx-auto w-56 md:w-full md:max-w-sm" />
        </div>
        <div>
          <Link href="/sanctuary" className="t-eyebrow hover:underline">
            The Sanctuary
          </Link>
          <h1 className="t-display mt-3">{r.name}</h1>
          {r.nameHi && <p lang="hi" className="mt-1 font-display text-xl text-[var(--atmo-muted)]">{r.nameHi}</p>}
          <p className="t-lede mt-5 max-w-xl">{r.description}</p>

          <ol className="mt-12 divide-y hairline border-y hairline">
            {r.practices.map((p) => {
              const locked = p.premium && !ents.has("premium_practices");
              return (
                <li key={p.id}>
                  <Link href={`/practice/${p.slug}`} className="group grid grid-cols-[auto_1fr_auto] items-center gap-5 py-6">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full border hairline font-display text-lg tabular-nums">{Math.round(p.durationSec / 60) || 1}′</span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--atmo-muted)]">
                        {p.kind.toLowerCase()}
                        {p.premium && (
                          <span className="inline-flex items-center gap-1 text-[var(--brass-text)] [[data-atmosphere=evening]_&]:text-[var(--brass)]">
                            {locked && <IconLock size={11} />} Plus
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block font-display text-xl group-hover:underline group-hover:decoration-[var(--brass)] group-hover:underline-offset-4">{p.title}</span>
                      <span className="mt-1 block text-[0.95rem] text-[var(--atmo-muted)]">{p.summary}</span>
                    </span>
                    <IconArrow size={18} className="text-[var(--atmo-muted)] transition-transform group-hover:translate-x-1" />
                  </Link>
                </li>
              );
            })}
          </ol>

          <nav aria-label="Other rooms" className="mt-14">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--atmo-muted)]">Other rooms</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {others.map((o) => (
                <li key={o.slug}>
                  <Link href={`/sanctuary/${o.slug}`} className="chip">
                    {o.name.replace("The ", "")}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </Container>
    </div>
  );
}
