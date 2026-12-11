import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { hasEntitlement } from "@/lib/commerce/entitlements";
import { getPrefs } from "@/lib/today/prefs";
import { SessionPlayer } from "@/components/player/session-player";
import { RoomArt } from "@/components/art/room-art";
import { Container } from "@/components/ui/kit";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ journeyDay?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await prisma.practice.findUnique({ where: { slug } });
  return p ? { title: p.title, description: p.summary } : {};
}

export default async function PracticePage({ params, searchParams }: Props) {
  const [{ slug }, { journeyDay }] = await Promise.all([params, searchParams]);
  const p = await prisma.practice.findUnique({ where: { slug }, include: { room: true } });
  if (!p || !p.published) notFound();
  const viewer = await getViewer();
  const [entitled, fav, { prefs }] = await Promise.all([
    p.premium ? hasEntitlement(viewer?.id, "premium_practices") : Promise.resolve(true),
    viewer ? prisma.favorite.findUnique({ where: { userId_kind_refId: { userId: viewer.id, kind: "PRACTICE", refId: p.id } } }) : null,
    getPrefs(viewer?.id),
  ]);

  let returnHref = p.room ? `/sanctuary/${p.room.slug}` : "/sanctuary";
  let journeyDayId: string | null = null;
  if (journeyDay && viewer) {
    const day = await prisma.journeyDay.findUnique({ where: { id: journeyDay }, include: { journey: true } });
    if (day && day.practiceId === p.id) {
      journeyDayId = day.id;
      returnHref = `/journeys/${day.journey.slug}`;
    }
  }

  if (!entitled) {
    return (
      <Container width="narrow" className="grid gap-10 py-16 md:grid-cols-[0.7fr_1.3fr] md:items-center">
        <RoomArt atmosphere={p.room?.atmosphere ?? "stillness"} className="mx-auto w-44 md:w-full" />
        <div>
          <p className="t-eyebrow">Temple Plus</p>
          <h1 className="t-title mt-3">{p.title}</h1>
          <p className="t-lede mt-4">{p.summary}</p>
          <p className="mt-6 text-[0.95rem] text-[var(--atmo-muted)]">This practice is part of Temple Plus. Every room also has practices that are free for everyone.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/membership" className="btn btn-primary">
              See Temple Plus
            </Link>
            <Link href={returnHref} className="btn btn-outline">
              Back to the room
            </Link>
          </div>
        </div>
      </Container>
    );
  }

  return (
    <SessionPlayer
      practice={{
        id: p.id,
        slug: p.slug,
        title: p.title,
        kind: p.kind,
        durationSec: p.durationSec,
        script: p.script as never,
        breathPattern: (p.breathPattern as never) ?? null,
        safetyNote: p.safetyNote,
        roomName: p.room?.name ?? null,
        roomSlug: p.room?.slug ?? null,
        atmosphere: p.room?.atmosphere ?? "stillness",
        soundscape: p.room?.soundscape ?? "drone",
        audioUrl: p.audioUrl,
      }}
      signedIn={Boolean(viewer)}
      initiallyFavorite={Boolean(fav)}
      journeyDayId={journeyDayId}
      returnHref={returnHref}
      textFirst={Boolean(prefs?.textFirst)}
    />
  );
}
