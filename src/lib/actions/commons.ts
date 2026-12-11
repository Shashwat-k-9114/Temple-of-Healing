"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireViewer, requirePermission, audit } from "@/lib/authz";
import { enforceRateLimit } from "@/lib/rate-limit";
import { isEnabled } from "@/lib/platform/flags";
import { screenClaims, screenHarassment } from "@/lib/moderation";
import { assessSafety } from "@/lib/ai/safety";
import { storeMedia } from "@/lib/storage/media";

const PostSchema = z.object({
  body: z.string().trim().max(5000).default(""),
  kind: z.enum(["TEXT", "IMAGE", "QUESTION", "SHARE", "CAROUSEL"]).default("TEXT"),
  communityId: z.string().optional(),
  sharedContentId: z.string().optional(),
  topics: z.array(z.string().trim().toLowerCase().max(30)).max(5).default([]),
});

export async function createPost(fd: FormData) {
  const viewer = await requireViewer();
  if (!(await isEnabled("commons_posting"))) throw new Error("Posting is paused right now.");
  enforceRateLimit(`post:${viewer.id}`, 20, 60 * 60_000);
  const data = PostSchema.parse({
    body: fd.get("body") ?? "",
    kind: fd.get("kind") || "TEXT",
    communityId: fd.get("communityId") || undefined,
    sharedContentId: fd.get("sharedContentId") || undefined,
    topics: String(fd.get("topics") ?? "").split(",").map((t) => t.trim()).filter(Boolean),
  });
  if (!data.body && !data.sharedContentId && !(fd.get("image") instanceof File)) throw new Error("Write something first.");
  if (data.communityId) {
    const member = await prisma.communityMember.findUnique({ where: { communityId_userId: { communityId: data.communityId, userId: viewer.id } } });
    if (!member) throw new Error("Join this community to post.");
  }
  if (data.sharedContentId) {
    const c = await prisma.contentItem.findUnique({ where: { id: data.sharedContentId } });
    if (!c || c.status !== "PUBLISHED") throw new Error("Content not found.");
  }
  const mediaUrls: string[] = [];
  const image = fd.get("image");
  if (image instanceof File && image.size > 0) {
    if (!image.type.startsWith("image/")) throw new Error("Images only.");
    const stored = await storeMedia(viewer.id, image);
    const asset = await prisma.mediaAsset.create({ data: { userId: viewer.id, kind: "CONTENT_MEDIA", storagePath: stored.storagePath, adapter: stored.adapter, mimeType: image.type, byteSize: image.size } });
    mediaUrls.push(`/api/public-media/${asset.id}`);
  }
  // Safeguards: harmful health claims and harassment are held for a moderator; a post that signals personal crisis is held privately and the author is shown help.
  const claims = screenClaims(data.body);
  const harassment = screenHarassment(data.body);
  const crisis = ["crisis", "emergency"].includes(assessSafety(data.body).level);
  const held = claims.length > 0 || harassment || crisis;
  const post = await prisma.post.create({
    data: {
      authorId: viewer.id,
      communityId: data.communityId ?? null,
      kind: mediaUrls.length ? "IMAGE" : data.kind,
      body: data.body,
      mediaUrls,
      topics: data.topics,
      sharedContentId: data.sharedContentId ?? null,
      status: held ? "PENDING_REVIEW" : "VISIBLE",
      moderationNote: held ? [...claims, harassment ? "harassment" : "", crisis ? "possible_crisis" : ""].filter(Boolean).join(",") : null,
    },
  });
  revalidatePath("/commons");
  return { id: post.id, status: post.status, crisis };
}

export async function deleteOwnPost(id: string) {
  const viewer = await requireViewer();
  await prisma.post.deleteMany({ where: { id, authorId: viewer.id } });
  revalidatePath("/commons");
}

export async function addComment(fd: FormData) {
  const viewer = await requireViewer();
  enforceRateLimit(`comment:${viewer.id}`, 60, 60 * 60_000);
  const postId = z.string().parse(fd.get("postId"));
  const body = z.string().trim().min(1).max(2000).parse(fd.get("body"));
  const post = await prisma.post.findUnique({ where: { id: postId } });
  if (!post || post.status !== "VISIBLE") throw new Error("Post not found.");
  const blocked = await prisma.userBlock.findFirst({ where: { blockerId: post.authorId, blockedId: viewer.id, mute: false } });
  if (blocked) throw new Error("You can't reply to this post.");
  const held = screenClaims(body).length > 0 || screenHarassment(body);
  await prisma.comment.create({ data: { postId, authorId: viewer.id, body, status: held ? "PENDING_REVIEW" : "VISIBLE" } });
  if (!held && post.authorId !== viewer.id) await prisma.notification.create({ data: { userId: post.authorId, kind: "comment", title: "Someone replied to your post", href: `/commons/post/${postId}` } });
  revalidatePath(`/commons/post/${postId}`);
  return { held };
}

export async function react(postId: string, kind: string) {
  const viewer = await requireViewer();
  const k = z.enum(["grateful", "insightful", "support"]).parse(kind);
  const existing = await prisma.reaction.findUnique({ where: { postId_userId: { postId, userId: viewer.id } } });
  if (existing && existing.kind === k) await prisma.reaction.delete({ where: { postId_userId: { postId, userId: viewer.id } } });
  else await prisma.reaction.upsert({ where: { postId_userId: { postId, userId: viewer.id } }, create: { postId, userId: viewer.id, kind: k }, update: { kind: k } });
  revalidatePath("/commons");
}

export async function toggleMembership(communityId: string) {
  const viewer = await requireViewer();
  const key = { communityId_userId: { communityId, userId: viewer.id } };
  const existing = await prisma.communityMember.findUnique({ where: key });
  if (existing) await prisma.communityMember.delete({ where: key });
  else await prisma.communityMember.create({ data: { communityId, userId: viewer.id } });
  revalidatePath("/commons");
  return { member: !existing };
}

export async function toggleTopicFollow(topic: string) {
  const viewer = await requireViewer();
  const t = z.string().trim().toLowerCase().min(2).max(30).parse(topic);
  const key = { followerId_targetType_targetId: { followerId: viewer.id, targetType: "TOPIC" as const, targetId: t } };
  const existing = await prisma.follow.findUnique({ where: key });
  if (existing) await prisma.follow.delete({ where: { id: existing.id } });
  else await prisma.follow.create({ data: { followerId: viewer.id, targetType: "TOPIC", targetId: t } });
  revalidatePath("/commons");
}

export async function blockOrMute(userId: string, mute: boolean) {
  const viewer = await requireViewer();
  if (userId === viewer.id) throw new Error("That's you.");
  await prisma.userBlock.upsert({ where: { blockerId_blockedId: { blockerId: viewer.id, blockedId: userId } }, create: { blockerId: viewer.id, blockedId: userId, mute }, update: { mute } });
  revalidatePath("/commons");
}

export async function unblock(userId: string) {
  const viewer = await requireViewer();
  await prisma.userBlock.deleteMany({ where: { blockerId: viewer.id, blockedId: userId } });
  revalidatePath("/commons");
}

const ReportSchema = z.object({
  targetType: z.enum(["post", "comment", "user", "expert", "review", "content"]),
  targetId: z.string().min(1).max(40),
  reason: z.enum(["misinformation", "harassment", "fraud", "miracle_claim", "spam", "self_harm", "other"]),
  details: z.string().trim().max(2000).optional(),
});

export async function fileReport(fd: FormData) {
  const viewer = await requireViewer();
  enforceRateLimit(`report:${viewer.id}`, 30, 24 * 60 * 60_000);
  const data = ReportSchema.parse({ targetType: fd.get("targetType"), targetId: fd.get("targetId"), reason: fd.get("reason"), details: fd.get("details") || undefined });
  await prisma.report.create({ data: { ...data, reporterId: viewer.id } });
  return { ok: true };
}

/** Moderator decision on a report: hide/remove content, or dismiss. Logged. */
export async function resolveReport(fd: FormData) {
  const viewer = await requirePermission("moderation.act");
  const id = z.string().parse(fd.get("id"));
  const action = z.enum(["hide", "remove", "dismiss", "suspend_expert"]).parse(fd.get("action"));
  const resolution = z.string().trim().max(1000).parse(fd.get("resolution") ?? "");
  const report = await prisma.report.findUniqueOrThrow({ where: { id } });
  if (action === "hide" || action === "remove") {
    const status = action === "hide" ? "HIDDEN" : "REMOVED";
    if (report.targetType === "post") await prisma.post.updateMany({ where: { id: report.targetId }, data: { status, moderationNote: resolution } });
    if (report.targetType === "comment") await prisma.comment.updateMany({ where: { id: report.targetId }, data: { status } });
    if (report.targetType === "review") await prisma.review.updateMany({ where: { id: report.targetId }, data: { status: "HIDDEN" } });
    if (report.targetType === "content") await prisma.contentItem.updateMany({ where: { id: report.targetId }, data: { status: "ARCHIVED" } });
  }
  if (action === "suspend_expert") {
    if (!viewer.permissions.has("experts.suspend")) throw new Error("Suspending experts requires the verifier role.");
    await prisma.expertProfile.updateMany({ where: { id: report.targetId }, data: { status: "SUSPENDED", statusReason: resolution } });
  }
  await prisma.report.update({ where: { id }, data: { status: action === "dismiss" ? "DISMISSED" : "ACTIONED", resolution, moderatorId: viewer.id, resolvedAt: new Date() } });
  await audit(viewer.id, `report.${action}`, "Report", id, { targetType: report.targetType, targetId: report.targetId });
  revalidatePath("/admin/moderation");
}

/** The author of moderated content may appeal once; a different moderator with appeals permission decides. */
export async function appealReport(fd: FormData) {
  const viewer = await requireViewer();
  const id = z.string().parse(fd.get("id"));
  const text = z.string().trim().min(10).max(2000).parse(fd.get("appealText"));
  const report = await prisma.report.findUniqueOrThrow({ where: { id } });
  const ownsTarget =
    (report.targetType === "post" && (await prisma.post.count({ where: { id: report.targetId, authorId: viewer.id } }))) ||
    (report.targetType === "comment" && (await prisma.comment.count({ where: { id: report.targetId, authorId: viewer.id } })));
  if (!ownsTarget || report.status !== "ACTIONED") throw new Error("This decision can't be appealed.");
  await prisma.report.update({ where: { id }, data: { status: "APPEALED", appealText: text } });
  revalidatePath("/admin/moderation");
}

export async function decideAppeal(fd: FormData) {
  const viewer = await requirePermission("moderation.appeals");
  const id = z.string().parse(fd.get("id"));
  const uphold = fd.get("decision") === "uphold";
  const report = await prisma.report.findUniqueOrThrow({ where: { id } });
  if (report.moderatorId === viewer.id && !viewer.isSuperAdmin) throw new Error("A different moderator must decide this appeal.");
  if (uphold) {
    if (report.targetType === "post") await prisma.post.updateMany({ where: { id: report.targetId }, data: { status: "VISIBLE" } });
    if (report.targetType === "comment") await prisma.comment.updateMany({ where: { id: report.targetId }, data: { status: "VISIBLE" } });
  }
  await prisma.report.update({ where: { id }, data: { status: uphold ? "APPEAL_UPHELD" : "APPEAL_DENIED" } });
  await audit(viewer.id, uphold ? "appeal.upheld" : "appeal.denied", "Report", id);
  revalidatePath("/admin/moderation");
}

/** Moderator review of posts held by automatic screening. */
export async function reviewHeldPost(fd: FormData) {
  const viewer = await requirePermission("moderation.act");
  const id = z.string().parse(fd.get("id"));
  const approve = fd.get("decision") === "approve";
  await prisma.post.update({ where: { id }, data: { status: approve ? "VISIBLE" : "REMOVED" } });
  await audit(viewer.id, approve ? "post.approved" : "post.removed", "Post", id);
  revalidatePath("/admin/moderation");
  revalidatePath("/commons");
}
