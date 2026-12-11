import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { RoomArt } from "@/components/art/room-art";
import { Container, PageHeader } from "@/components/ui/kit";

export const metadata: Metadata = { title: "The Sanctuary", description: "Seven rooms for stillness, release, rest and renewal." };
export const revalidate = 300;

export default async function SanctuaryPage() {
  const rooms = await prisma.sanctuaryRoom.findMany({
    where: { published: true },
    orderBy: { order: "asc" },
    include: { practices: { where: { published: true }, select: { id: true, durationSec: true } } },
  });
  return (
    <Container className="pb-10 pt-10 md:pt-16">
      <PageHeader eyebrow="The Sanctuary" title="Seven rooms. Enter the one you need." lede="Each room holds a few practices and its own atmosphere. Sound is always optional, and you can leave at any moment." />
      <ol className="mt-14 grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
        {rooms.map((r, i) => (
          <li key={r.id} className={`rise ${i % 4 === 1 || i % 4 === 3 ? "lg:mt-16" : ""}`} style={{ animationDelay: `${i * 70}ms` }}>
            <Link href={`/sanctuary/${r.slug}`} className="group block">
              <RoomArt atmosphere={r.atmosphere} className="w-full transition-transform duration-700 group-hover:-translate-y-1.5" />
              <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--atmo-muted)]">
                {r.practices.length} practices · {Math.round(r.practices.reduce((a, p) => a + p.durationSec, 0) / 60)} min in all
              </p>
              <h2 className="mt-1.5 font-display text-2xl leading-tight group-hover:underline group-hover:decoration-[var(--brass)] group-hover:underline-offset-4">{r.name}</h2>
              <p className="mt-1 text-[0.95rem] italic text-[var(--atmo-muted)]">{r.tagline}</p>
            </Link>
          </li>
        ))}
      </ol>
    </Container>
  );
}
