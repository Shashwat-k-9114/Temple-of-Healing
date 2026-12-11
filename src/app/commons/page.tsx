import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { rankedFeed } from "@/lib/commons/feed";
import { Container, EmptyState } from "@/components/ui/kit";
import { PostCard } from "./post-card";
import { Composer } from "./composer";
import { TopicFollow, JoinButton } from "./follow-buttons";

export const metadata: Metadata = { title: "Temple Commons", description: "A calm, moderated community for learning and sharing about wellbeing." };
export const dynamic = "force-dynamic";

const TOPICS = ["meditation", "sleep", "breath", "yoga", "gratitude", "stress", "ayurveda", "evidence"];

export default async function CommonsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const viewer = await getViewer();
  const [posts, communities, memberships, topicFollows] = await Promise.all([
    rankedFeed(viewer?.id ?? null, { following: tab === "following" }),
    prisma.community.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { members: true } } } }),
    viewer ? prisma.communityMember.findMany({ where: { userId: viewer.id } }) : [],
    viewer ? prisma.follow.findMany({ where: { followerId: viewer.id, targetType: "TOPIC" } }) : [],
  ]);
  const joined = new Set(memberships.map((m) => m.communityId));
  const followed = new Set(topicFollows.map((f) => f.targetId));
  return (
    <Container className="pb-24 pt-10 md:pt-16">
      <div className="grid gap-12 lg:grid-cols-[1fr_19rem]">
        <div className="min-w-0">
          <p className="t-eyebrow">Temple Commons</p>
          <h1 className="t-title mt-3">Learn together, gently.</h1>
          <p className="mt-3 max-w-xl text-[var(--atmo-muted)]">A moderated space for sharing what helps. Your journal, check-ins and Guide conversations are never part of this — only what you choose to post.</p>
          <div className="mt-8 flex gap-2" role="tablist" aria-label="Feed">
            <Link href="/commons" role="tab" aria-selected={tab !== "following"} className="chip" aria-pressed={tab !== "following"}>For you</Link>
            <Link href="/commons?tab=following" role="tab" aria-selected={tab === "following"} className="chip" aria-pressed={tab === "following"}>Following</Link>
          </div>
          <div className="mt-6">
            {viewer ? <Composer communities={communities.filter((c) => joined.has(c.id)).map((c) => ({ id: c.id, name: c.name }))} /> : <p className="surface p-4 text-sm"><Link href="/sign-in?callbackUrl=/commons" className="underline">Sign in</Link> to post, reply and follow topics.</p>}
          </div>
          {posts.length === 0 ? (
            <div className="mt-8"><EmptyState title={tab === "following" ? "Nothing from what you follow yet." : "The Commons is quiet."} body={tab === "following" ? "Follow topics or join communities to shape this view." : "Be the first to share something that helped."} /></div>
          ) : (
            <div className="mt-4">
              {posts.map((p) => <PostCard key={p.id} post={p} viewerId={viewer?.id ?? null} />)}
              <p className="py-10 text-center text-sm text-[var(--atmo-muted)]">You&apos;re all caught up. <Link href="/sanctuary" className="underline">Perhaps a moment in the Sanctuary?</Link></p>
            </div>
          )}
        </div>
        <aside className="space-y-10 lg:sticky lg:top-24 lg:self-start">
          <section>
            <h2 className="label">Communities</h2>
            <ul className="divide-y hairline border-y hairline">
              {communities.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                  <Link href={`/commons/c/${c.slug}`} className="min-w-0">
                    <span className="block font-display text-lg leading-tight hover:underline">{c.name}</span>
                    <span className="text-xs text-[var(--atmo-muted)]">{c._count.members} members</span>
                  </Link>
                  {viewer && <JoinButton communityId={c.id} initial={joined.has(c.id)} />}
                </li>
              ))}
            </ul>
          </section>
          {viewer && (
            <section>
              <h2 className="label">Follow topics</h2>
              <div className="flex flex-wrap gap-1.5">{TOPICS.map((t) => <TopicFollow key={t} topic={t} initial={followed.has(t)} />)}</div>
            </section>
          )}
          <p className="text-xs leading-relaxed text-[var(--atmo-muted)]">Community guidelines: be kind; share experience, not medical advice; no cure claims or selling. Reports are reviewed by moderators, and every decision can be appealed.</p>
        </aside>
      </div>
    </Container>
  );
}
