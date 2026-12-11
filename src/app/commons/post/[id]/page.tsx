import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { postInclude } from "@/lib/commons/feed";
import { Container } from "@/components/ui/kit";
import { PostCard } from "../../post-card";
import { CommentForm } from "./comment-form";

export const metadata: Metadata = { title: "Post" };

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await getViewer();
  const post = await prisma.post.findUnique({ where: { id }, include: postInclude });
  if (!post || (post.status !== "VISIBLE" && post.authorId !== viewer?.id)) notFound();
  const comments = await prisma.comment.findMany({
    where: { postId: id, OR: [{ status: "VISIBLE" }, ...(viewer ? [{ authorId: viewer.id }] : [])] },
    orderBy: { createdAt: "asc" },
    include: { author: { select: { name: true, expertProfile: { select: { status: true, profession: true, isDemo: true } } } } },
  });
  return (
    <Container width="text" className="pb-24 pt-10 md:pt-16">
      <Link href="/commons" className="t-eyebrow hover:underline">Temple Commons</Link>
      {post.status !== "VISIBLE" && <p className="mt-4 rounded-md border border-dashed px-3 py-2 text-sm">Only you can see this post while it&apos;s {post.status === "PENDING_REVIEW" ? "awaiting review" : post.status.toLowerCase()}.</p>}
      <PostCard post={post} viewerId={viewer?.id ?? null} full />
      <section aria-label="Replies" className="mt-6">
        <ol className="space-y-5">
          {comments.map((c) => (
            <li key={c.id} className="border-l-2 hairline pl-4">
              <p className="text-sm font-medium">
                {c.author.name ?? "Member"}
                {c.author.expertProfile?.status === "VERIFIED" && <span className="badge ml-2 !py-0 text-[0.65rem]">{c.author.expertProfile.isDemo ? "demo" : `✓ ${c.author.expertProfile.profession}`}</span>}
                {c.status !== "VISIBLE" && <span className="ml-2 text-xs text-[var(--atmo-muted)]">(awaiting review)</span>}
              </p>
              <p className="mt-1 whitespace-pre-line">{c.body}</p>
            </li>
          ))}
        </ol>
        {viewer ? <CommentForm postId={post.id} /> : <p className="mt-6 text-sm"><Link href={`/sign-in?callbackUrl=/commons/post/${post.id}`} className="underline">Sign in</Link> to reply.</p>}
      </section>
    </Container>
  );
}
