import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getT } from "@/lib/i18n/server";
import { Container } from "@/components/ui/kit";
import { IconArrow } from "@/components/ui/icons";
import { RoomArt } from "@/components/art/room-art";

export const metadata: Metadata = { title: "Discover" };
export const dynamic = "force-dynamic";

export default async function DiscoverPage() {
  const { t } = await getT();
  const [techniques, experts, content, courses, events, communities, journeys] = await Promise.all([
    prisma.technique.count({ where: { publishState: "PUBLISHED" } }),
    prisma.expertProfile.count({ where: { status: "VERIFIED" } }),
    prisma.contentItem.count({ where: { status: "PUBLISHED" } }),
    prisma.course.count({ where: { status: "PUBLISHED" } }),
    prisma.event.count({ where: { status: "PUBLISHED", endsAt: { gte: new Date() } } }),
    prisma.community.count(),
    prisma.journey.count({ where: { published: true } }),
  ]);
  const doors = [
    { href: "/library", title: t("nav.wisdom"), body: "India's healing traditions, classified honestly by evidence.", count: `${techniques} traditions`, art: "reflection" },
    { href: "/journeys", title: t("nav.journeys"), body: "Multi-day programmes that wait for you.", count: `${journeys} journeys`, art: "renewal" },
    { href: "/experts", title: t("nav.experts"), body: "Verified clinicians and wellbeing professionals.", count: `${experts} verified`, art: "within" },
    { href: "/studios", title: t("nav.studios"), body: "Articles, talks, audio and visual guides.", count: `${content} pieces`, art: "release" },
    { href: "/academy", title: t("nav.academy"), body: "Courses to learn at your own pace.", count: `${courses} courses`, art: "balance" },
    { href: "/experiences", title: t("nav.experiences"), body: "Workshops, sittings and retreats.", count: `${events} upcoming`, art: "stillness" },
    { href: "/commons", title: t("nav.commons"), body: "A calm, moderated community.", count: `${communities} communities`, art: "rest" },
  ];
  return (
    <Container className="pb-24 pt-10 md:pt-16">
      <p className="t-eyebrow">{t("nav.discover")}</p>
      <h1 className="t-title mt-3">Every door in the temple.</h1>
      <form action="/search" className="mt-8 max-w-xl"><label htmlFor="d-search" className="sr-only">Search</label><input id="d-search" name="q" type="search" placeholder="Search practices, traditions, experts, articles…" className="field" /></form>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {doors.map((d) => (
          <li key={d.href}>
            <Link href={d.href} className="surface group grid h-full grid-cols-[4.5rem_1fr] items-center gap-5 p-5 hover:border-[var(--atmo-accent)]">
              <RoomArt atmosphere={d.art} className="w-full" />
              <span>
                <span className="flex items-center justify-between font-display text-2xl">{d.title}<IconArrow size={18} className="text-[var(--atmo-muted)] transition-transform group-hover:translate-x-1" /></span>
                <span className="mt-1 block text-sm text-[var(--atmo-muted)]">{d.body}</span>
                <span className="mt-2 block text-xs uppercase tracking-[0.12em] text-[var(--brass-text)]">{d.count}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Container>
  );
}
