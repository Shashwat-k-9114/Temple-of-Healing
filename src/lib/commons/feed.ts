import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

/**
 * Feed ranking built for value, not compulsion. Signals: what you chose to
 * follow, credibility (verified experts, reviewed Studios content), and
 * "insightful/grateful" reactions — decayed by age. No engagement-bait
 * signals (comment storms, outrage), no infinite scroll: the feed ends.
 */
export const postInclude = {
  author: { select: { id: true, name: true, handle: true, expertProfile: { select: { id: true, slug: true, status: true, isDemo: true, profession: true } } } },
  community: { select: { slug: true, name: true } },
  sharedContent: { select: { slug: true, title: true, type: true, summary: true } },
  reactions: { select: { kind: true, userId: true } },
  _count: { select: { comments: { where: { status: "VISIBLE" } } } },
} satisfies Prisma.PostInclude;

export type FeedPost = Prisma.PostGetPayload<{ include: typeof postInclude }>;

export async function rankedFeed(viewerId: string | null, opts: { communityId?: string; following?: boolean; limit?: number } = {}) {
  const [follows, memberships, blocks] = viewerId
    ? await Promise.all([
        prisma.follow.findMany({ where: { followerId: viewerId } }),
        prisma.communityMember.findMany({ where: { userId: viewerId }, select: { communityId: true } }),
        prisma.userBlock.findMany({ where: { blockerId: viewerId }, select: { blockedId: true } }),
      ])
    : [[], [], []];
  const topics = new Set(follows.filter((f) => f.targetType === "TOPIC").map((f) => f.targetId));
  const experts = new Set(follows.filter((f) => f.targetType === "EXPERT").map((f) => f.targetId));
  const communities = new Set(memberships.map((m) => m.communityId));
  const hidden = blocks.map((b) => b.blockedId);

  const since = new Date(Date.now() - 45 * 86_400_000);
  const posts = await prisma.post.findMany({
    where: {
      status: "VISIBLE",
      createdAt: { gte: since },
      authorId: { notIn: hidden },
      ...(opts.communityId ? { communityId: opts.communityId } : {}),
    },
    include: postInclude,
    orderBy: { createdAt: "desc" },
    take: 300,
  });

  const now = Date.now();
  const scored = posts
    .map((p) => {
      const ageH = (now - p.createdAt.getTime()) / 3_600_000;
      const expertId = p.author.expertProfile?.status === "VERIFIED" ? p.author.expertProfile.id : null;
      let s = 0;
      if (p.topics.some((t) => topics.has(t))) s += 3;
      if (p.communityId && communities.has(p.communityId)) s += 2.5;
      if (expertId && experts.has(expertId)) s += 3;
      if (p.author.expertProfile?.status === "VERIFIED" && !p.author.expertProfile.isDemo) s += 1.5;
      if (p.sharedContent) s += 1;
      s += Math.min(2, p.reactions.filter((r) => r.kind === "insightful").length * 0.3 + p.reactions.filter((r) => r.kind === "grateful").length * 0.15);
      const following = s >= 2.5;
      return { p, score: s / Math.pow(1 + ageH / 24, 0.8), following };
    })
    .filter((x) => (opts.following ? x.following : true))
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, opts.limit ?? 30).map((x) => x.p);
}
