import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { rankedFeed } from "@/lib/commons/feed";
import { Container, EmptyState } from "@/components/ui/kit";
import { PostCard } from "../../post-card";
import { Composer } from "../../composer";
import { JoinButton } from "../../follow-buttons";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = await prisma.community.findUnique({ where: { slug: (await params).slug } });
  return c ? { title: c.name, description: c.description } : {};
}

export default async function CommunityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const viewer = await getViewer();
  const c = await prisma.community.findUnique({ where: { slug }, include: { _count: { select: { members: true } } } });
  if (!c) notFound();
  const [posts, member] = await Promise.all([
    rankedFeed(viewer?.id ?? null, { communityId: c.id, limit: 50 }),
    viewer ? prisma.communityMember.findUnique({ where: { communityId_userId: { communityId: c.id, userId: viewer.id } } }) : null,
  ]);
  return (
    <Container width="narrow" className="pb-24 pt-10 md:pt-16">
      <Link href="/commons" className="t-eyebrow hover:underline">Temple Commons</Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-title">{c.name}</h1>
          <p className="mt-2 text-[var(--atmo-muted)]">{c.description} · {c._count.members} members</p>
        </div>
        {viewer && <JoinButton communityId={c.id} initial={Boolean(member)} />}
      </div>
      <details className="surface mt-6 p-4 text-sm">
        <summary className="cursor-pointer font-medium">Community rules</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">{c.rules.split("\n").map((r) => <li key={r}>{r}</li>)}</ul>
      </details>
      {member && <div className="mt-6"><Composer communities={[{ id: c.id, name: c.name }]} defaultCommunity={c.id} /></div>}
      {posts.length === 0 ? <div className="mt-8"><EmptyState title="No posts yet." body={member ? "Start the conversation." : "Join to start the conversation."} /></div> : <div className="mt-4">{posts.map((p) => <PostCard key={p.id} post={p} viewerId={viewer?.id ?? null} />)}</div>}
    </Container>
  );
}
