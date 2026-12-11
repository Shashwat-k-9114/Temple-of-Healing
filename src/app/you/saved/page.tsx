import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { Container, EmptyState } from "@/components/ui/kit";

export const metadata: Metadata = { title: "Saved" };

export default async function SavedPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in?callbackUrl=/you/saved");
  const favs = await prisma.favorite.findMany({ where: { userId: viewer.id }, orderBy: { createdAt: "desc" } });
  const ids = (k: string) => favs.filter((f) => f.kind === k).map((f) => f.refId);
  const [practices, techniques, content, experts] = await Promise.all([
    prisma.practice.findMany({ where: { id: { in: ids("PRACTICE") } }, select: { slug: true, title: true } }),
    prisma.technique.findMany({ where: { id: { in: ids("TECHNIQUE") } }, select: { slug: true, name: true } }),
    prisma.contentItem.findMany({ where: { id: { in: ids("CONTENT") } }, select: { slug: true, title: true } }),
    prisma.expertProfile.findMany({ where: { id: { in: ids("EXPERT") } }, select: { slug: true, displayName: true } }),
  ]);
  const groups: [string, { href: string; label: string }[]][] = [
    ["Practices", practices.map((p) => ({ href: `/practice/${p.slug}`, label: p.title }))],
    ["Traditions", techniques.map((t) => ({ href: `/library/${t.slug}`, label: t.name }))],
    ["From Studios", content.map((c) => ({ href: `/studios/${c.slug}`, label: c.title }))],
    ["Experts", experts.map((e) => ({ href: `/experts/${e.slug}`, label: e.displayName }))],
  ];
  return (
    <Container width="narrow" className="pb-24 pt-10 md:pt-16">
      <Link href="/you" className="t-eyebrow hover:underline">
        You
      </Link>
      <h1 className="t-title mt-3">Saved</h1>
      {favs.length === 0 ? (
        <div className="mt-10">
          <EmptyState title="Nothing saved yet." body="Use Save or Bookmark on practices, traditions, articles and experts to gather them here." />
        </div>
      ) : (
        <div className="mt-10 grid gap-10 md:grid-cols-2">
          {groups
            .filter(([, items]) => items.length)
            .map(([title, items]) => (
              <section key={title}>
                <h2 className="t-eyebrow">{title}</h2>
                <ul className="mt-3 divide-y hairline border-y hairline">
                  {items.map((i) => (
                    <li key={i.href}>
                      <Link href={i.href} className="block py-3 font-display text-lg hover:underline">
                        {i.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
        </div>
      )}
    </Container>
  );
}
