import Link from "next/link";
import type { FeedPost } from "@/lib/commons/feed";
import { renderMarkdown } from "@/lib/markdown";
import { PostActions } from "./post-actions";

export function PostCard({ post, viewerId, full = false }: { post: FeedPost; viewerId: string | null; full?: boolean }) {
  const expert = post.author.expertProfile;
  const verified = expert?.status === "VERIFIED";
  const counts = { grateful: 0, insightful: 0, support: 0 } as Record<string, number>;
  post.reactions.forEach((r) => (counts[r.kind] = (counts[r.kind] ?? 0) + 1));
  const mine = post.reactions.find((r) => r.userId === viewerId)?.kind ?? null;
  return (
    <article className="border-b hairline py-6" aria-labelledby={`p-${post.id}`}>
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span id={`p-${post.id}`} className="font-medium">
          {verified && expert ? <Link href={`/experts/${expert.slug}`} className="hover:underline">{post.author.name}</Link> : post.author.name ?? "Member"}
        </span>
        {verified && expert && <span className="badge !py-0 text-[0.65rem]" title={expert.isDemo ? "Demonstration profile" : "Verified professional"}>{expert.isDemo ? "demo" : `✓ ${expert.profession}`}</span>}
        {post.community && <Link href={`/commons/c/${post.community.slug}`} className="text-[var(--atmo-muted)] hover:underline">in {post.community.name}</Link>}
        <span className="text-[var(--atmo-muted)]">· {post.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
        {post.kind === "QUESTION" && <span className="badge !py-0 text-[0.65rem]">question</span>}
      </header>
      {post.body && (
        <Link href={`/commons/post/${post.id}`} className="block">
          <div className={`prose-temple mt-2 !text-[1.05rem] ${full ? "" : "line-clamp-6"}`} dangerouslySetInnerHTML={{ __html: renderMarkdown(post.body) }} />
        </Link>
      )}
      {post.mediaUrls.map((u) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={u} src={u} alt="Image shared by the author" className="mt-3 max-h-96 rounded-[var(--radius-md)] object-cover" loading="lazy" />
      ))}
      {post.sharedContent && (
        <Link href={`/studios/${post.sharedContent.slug}`} className="surface mt-3 block p-4 hover:border-[var(--atmo-accent)]">
          <span className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-[var(--atmo-muted)]">Temple Studios · {post.sharedContent.type.toLowerCase().replace("_", " ")}</span>
          <span className="mt-1 block font-display text-lg">{post.sharedContent.title}</span>
          <span className="mt-1 line-clamp-2 block text-sm text-[var(--atmo-muted)]">{post.sharedContent.summary}</span>
        </Link>
      )}
      {post.topics.length > 0 && <p className="mt-2 text-xs text-[var(--atmo-muted)]">{post.topics.map((t) => `#${t}`).join(" ")}</p>}
      <PostActions postId={post.id} authorId={post.author.id} viewerId={viewerId} counts={counts} mine={mine} comments={post._count.comments} />
    </article>
  );
}
