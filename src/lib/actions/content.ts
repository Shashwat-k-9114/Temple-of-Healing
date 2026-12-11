"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireViewer, requirePermission, audit, getViewer } from "@/lib/authz";
import { enforceRateLimit } from "@/lib/rate-limit";
import { storeMedia } from "@/lib/storage/media";
import { screenClaims } from "@/lib/moderation";

const TYPES = ["ARTICLE", "VIDEO", "SHORT", "PODCAST", "AUDIO", "SLEEP_STORY", "CAROUSEL", "VISUAL_GUIDE", "RESEARCH_EXPLAINER", "RESOURCE", "LIVE_RECORDING"] as const;
const IMPRINTS = ["temple_talks", "temple_originals", "temple_moments", "temple_audio", "temple_editorial", "temple_live"] as const;

const ContentSchema = z.object({
  id: z.string().optional(),
  type: z.enum(TYPES),
  imprint: z.enum(IMPRINTS),
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(10).max(600),
  body: z.string().trim().max(60000).optional(),
  slides: z.array(z.object({ heading: z.string().max(120), text: z.string().max(400) })).max(15).optional(),
  mediaUrl: z
    .string()
    .trim()
    .refine((u) => u.startsWith("/api/public-media/") || /^https:\/\//.test(u), "Media must be an https link or an uploaded file")
    .optional(),
  durationSec: z.coerce.number().int().min(0).max(6 * 3600).optional(),
  transcript: z.string().max(200000).optional(),
  chapters: z.array(z.object({ at: z.number().int().min(0), title: z.string().max(120) })).max(60).optional(),
  topics: z.array(z.string().trim().toLowerCase().max(30)).max(10),
  premium: z.boolean(),
  rightsHolder: z.string().trim().min(2).max(160),
  license: z.enum(["original", "licensed", "cc-by", "cc-by-sa", "public-domain", "permission"]),
  rightsNotes: z.string().trim().max(2000).optional(),
  techniqueSlugs: z.array(z.string()).max(10).default([]),
});

function parseChapters(raw: string): { at: number; title: string }[] {
  return raw
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const m = l.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s+(.+)$/);
      if (!m) return null;
      const at = m[3] ? +m[1] * 3600 + +m[2] * 60 + +m[3] : +m[1] * 60 + +m[2];
      return { at, title: m[4].slice(0, 120) };
    })
    .filter(Boolean) as { at: number; title: string }[];
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .slice(0, 70);
}

async function canEdit(contentId: string) {
  const viewer = await requireViewer();
  const item = await prisma.contentItem.findUnique({ where: { id: contentId } });
  if (!item) throw new Error("Not found.");
  const isEditor = viewer.permissions.has("content.edit");
  if (item.authorId !== viewer.id && !isEditor) throw new Error("Not found.");
  return { viewer, item, isEditor };
}

/** Creates or updates a draft. Authors are verified experts or editorial staff. */
export async function saveContent(fd: FormData) {
  const viewer = await requireViewer();
  enforceRateLimit(`content:save:${viewer.id}`, 120, 60 * 60_000);
  const expert = await prisma.expertProfile.findUnique({ where: { userId: viewer.id } });
  const isEditor = viewer.permissions.has("content.edit");
  if (!isEditor && expert?.status !== "VERIFIED") throw new Error("Only verified experts and editorial staff can publish content.");

  let slides: { heading: string; text: string }[] | undefined;
  const headings = fd.getAll("slideHeading").map(String);
  const texts = fd.getAll("slideText").map(String);
  if (headings.length) slides = headings.map((h, i) => ({ heading: h, text: texts[i] ?? "" })).filter((s) => s.heading || s.text);

  const data = ContentSchema.parse({
    id: fd.get("id") || undefined,
    type: fd.get("type"),
    imprint: fd.get("imprint"),
    title: fd.get("title"),
    summary: fd.get("summary"),
    body: fd.get("body") || undefined,
    slides,
    mediaUrl: fd.get("mediaUrl") || undefined,
    durationSec: fd.get("durationMin") ? Math.round(Number(fd.get("durationMin")) * 60) : undefined,
    transcript: fd.get("transcript") || undefined,
    chapters: fd.get("chapters") ? parseChapters(String(fd.get("chapters"))) : undefined,
    topics: String(fd.get("topics") ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    premium: fd.get("premium") === "on",
    rightsHolder: fd.get("rightsHolder"),
    license: fd.get("license"),
    rightsNotes: fd.get("rightsNotes") || undefined,
    techniqueSlugs: fd.getAll("techniqueSlugs").map(String),
  });

  // Optional uploads (audio / image only — large video should be hosted on a media CDN and linked).
  const media = fd.get("mediaFile");
  let mediaUrl = data.mediaUrl;
  if (media instanceof File && media.size > 0) {
    const stored = await storeMedia(viewer.id, media);
    const asset = await prisma.mediaAsset.create({ data: { userId: viewer.id, kind: "CONTENT_MEDIA", storagePath: stored.storagePath, adapter: stored.adapter, mimeType: media.type.split(";")[0], byteSize: media.size } });
    mediaUrl = `/api/public-media/${asset.id}`;
  }
  const thumb = fd.get("thumbnailFile");
  let thumbnailUrl: string | undefined;
  if (thumb instanceof File && thumb.size > 0) {
    if (!thumb.type.startsWith("image/")) throw new Error("Thumbnails must be images.");
    const stored = await storeMedia(viewer.id, thumb);
    const asset = await prisma.mediaAsset.create({ data: { userId: viewer.id, kind: "CONTENT_THUMBNAIL", storagePath: stored.storagePath, adapter: stored.adapter, mimeType: thumb.type, byteSize: thumb.size } });
    thumbnailUrl = `/api/public-media/${asset.id}`;
  }

  const techniques = data.techniqueSlugs.length ? await prisma.technique.findMany({ where: { slug: { in: data.techniqueSlugs } }, select: { id: true } }) : [];
  const fields = {
    type: data.type,
    imprint: data.imprint,
    title: data.title,
    summary: data.summary,
    body: data.body ?? null,
    slides: data.slides ?? undefined,
    mediaUrl: mediaUrl ?? null,
    ...(thumbnailUrl ? { thumbnailUrl } : {}),
    durationSec: data.durationSec ?? null,
    transcript: data.transcript ?? null,
    chapters: data.chapters ?? undefined,
    topics: data.topics,
    premium: data.premium,
    rightsHolder: data.rightsHolder,
    license: data.license,
    rightsNotes: data.rightsNotes ?? null,
  };

  let id = data.id;
  if (id) {
    const { item } = await canEdit(id);
    // Editing published content sends it back through review unless an editor makes the change.
    const status = item.status === "PUBLISHED" && !isEditor ? "IN_REVIEW" : item.status;
    await prisma.contentItem.update({ where: { id }, data: { ...fields, status } });
  } else {
    let slug = slugify(data.title) || "untitled";
    if (await prisma.contentItem.findUnique({ where: { slug } })) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
    const created = await prisma.contentItem.create({ data: { ...fields, slug, authorId: viewer.id, expertId: expert?.status === "VERIFIED" ? expert.id : null, status: "DRAFT" } });
    id = created.id;
  }
  await prisma.contentTechnique.deleteMany({ where: { contentId: id } });
  if (techniques.length) await prisma.contentTechnique.createMany({ data: techniques.map((t) => ({ contentId: id!, techniqueId: t.id })) });
  revalidatePath("/pro/studio");
  revalidatePath("/admin/content");
  return { id };
}

export async function submitContentForReview(id: string) {
  const { viewer, item } = await canEdit(id);
  if (!["DRAFT", "CHANGES_REQUESTED"].includes(item.status)) throw new Error("Only drafts can be submitted.");
  const flags = screenClaims(`${item.title}\n${item.summary}\n${item.body ?? ""}`);
  await prisma.contentItem.update({ where: { id }, data: { status: "IN_REVIEW", reviewNotes: flags.length ? `Automatic screening flagged: ${flags.join(", ")}` : null } });
  await audit(viewer.id, "content.submitted", "ContentItem", id, { flags });
  revalidatePath("/pro/studio");
  revalidatePath("/admin/content");
}

const ReviewSchema = z.object({ id: z.string(), decision: z.enum(["publish", "schedule", "changes", "archive"]), notes: z.string().trim().max(2000).optional(), publishAt: z.string().optional() });

/** Editorial decision. Requires content.review — authors can never publish their own work directly. */
export async function reviewContent(fd: FormData) {
  const viewer = await requirePermission("content.review");
  const data = ReviewSchema.parse({ id: fd.get("id"), decision: fd.get("decision"), notes: fd.get("notes") || undefined, publishAt: fd.get("publishAt") || undefined });
  const item = await prisma.contentItem.findUniqueOrThrow({ where: { id: data.id } });
  if (data.decision !== "archive" && !item.rightsHolder) throw new Error("Rights information is required before publishing.");
  const update =
    data.decision === "publish"
      ? { status: "PUBLISHED" as const, publishAt: new Date() }
      : data.decision === "schedule"
        ? { status: "SCHEDULED" as const, publishAt: new Date(z.string().min(1).parse(data.publishAt)) }
        : data.decision === "changes"
          ? { status: "CHANGES_REQUESTED" as const }
          : { status: "ARCHIVED" as const };
  await prisma.contentItem.update({ where: { id: item.id }, data: { ...update, reviewerId: viewer.id, reviewNotes: data.notes ?? item.reviewNotes } });
  await prisma.notification.create({ data: { userId: item.authorId, kind: "content", title: `“${item.title}”: ${data.decision === "changes" ? "changes requested" : data.decision === "archive" ? "archived" : data.decision === "schedule" ? "scheduled" : "published"}`, href: "/pro/studio" } });
  await audit(viewer.id, `content.${data.decision}`, "ContentItem", item.id);
  revalidatePath("/studios");
  revalidatePath(`/studios/${item.slug}`);
  revalidatePath("/admin/content");
}

/** Publishes scheduled items whose time has come (called on Studios render and by a cron route). */
export async function releaseScheduledContent() {
  await prisma.contentItem.updateMany({ where: { status: "SCHEDULED", publishAt: { lte: new Date() } }, data: { status: "PUBLISHED" } });
}

export async function savePlaybackProgress(contentId: string, positionSec: number, completed: boolean) {
  const viewer = await getViewer();
  if (!viewer) return;
  const pos = z.number().int().min(0).max(6 * 3600).parse(Math.round(positionSec));
  await prisma.playbackProgress.upsert({
    where: { userId_contentId: { userId: viewer.id, contentId } },
    create: { userId: viewer.id, contentId, positionSec: pos, completed },
    update: { positionSec: pos, completed },
  });
}

export async function saveBookmarks(contentId: string, bookmarks: number[]) {
  const viewer = await requireViewer();
  const list = z.array(z.number().int().min(0)).max(50).parse(bookmarks.map((b) => Math.round(b)));
  await prisma.playbackProgress.upsert({
    where: { userId_contentId: { userId: viewer.id, contentId } },
    create: { userId: viewer.id, contentId, bookmarks: list },
    update: { bookmarks: list },
  });
}

// ---------------------------------------------------------------------------
// Distribution workspace
// ---------------------------------------------------------------------------

const CHANNEL_FORMATS: Record<string, string[]> = {
  instagram: ["reel", "carousel", "post", "story"],
  youtube: ["video"],
  youtube_shorts: ["short"],
  spotify: ["episode"],
  linkedin: ["post", "article", "carousel"],
  pinterest: ["pin"],
  whatsapp: ["status", "channel post"],
  x: ["post", "thread"],
};

const VariantSchema = z.object({
  contentId: z.string(),
  channel: z.enum(Object.keys(CHANNEL_FORMATS) as [string, ...string[]]),
  format: z.string().max(30),
  caption: z.string().trim().min(1).max(3000),
  hashtags: z.array(z.string().trim().max(40).transform((h) => h.replace(/^#/, ""))).max(30),
  scheduledFor: z.string().optional(),
  campaignId: z.string().optional(),
});

export async function createDistributionVariant(fd: FormData) {
  const viewer = await requireViewer();
  const data = VariantSchema.parse({
    contentId: fd.get("contentId"),
    channel: fd.get("channel"),
    format: fd.get("format"),
    caption: fd.get("caption"),
    hashtags: String(fd.get("hashtags") ?? "")
      .split(/[\s,]+/)
      .filter(Boolean),
    scheduledFor: fd.get("scheduledFor") || undefined,
    campaignId: fd.get("campaignId") || undefined,
  });
  const item = await prisma.contentItem.findUniqueOrThrow({ where: { id: data.contentId } });
  const isEditor = viewer.permissions.has("distribution.manage");
  if (item.authorId !== viewer.id && !isEditor) throw new Error("Not found.");
  const campaign = data.campaignId ? await prisma.campaign.findUnique({ where: { id: data.campaignId } }) : null;
  const base = process.env.AUTH_URL ?? "https://temple-of-healing.vercel.app";
  const utm = new URL(`/studios/${item.slug}`, base);
  utm.searchParams.set("utm_source", data.channel);
  utm.searchParams.set("utm_medium", "social");
  utm.searchParams.set("utm_campaign", campaign?.utmCampaign ?? item.slug);
  utm.searchParams.set("utm_content", data.format.replace(/\s+/g, "_"));
  await prisma.distributionVariant.create({
    data: { contentId: item.id, channel: data.channel, format: data.format, caption: data.caption, hashtags: data.hashtags, scheduledFor: data.scheduledFor ? new Date(data.scheduledFor) : null, campaignId: campaign?.id ?? null, utmUrl: utm.toString(), status: "draft" },
  });
  revalidatePath(`/pro/studio/${item.id}/distribute`);
  revalidatePath("/admin/distribution");
}

export async function approveVariant(id: string) {
  const viewer = await requirePermission("distribution.manage");
  await prisma.distributionVariant.update({ where: { id }, data: { status: "approved", approvedBy: viewer.id } });
  revalidatePath("/admin/distribution");
}

export async function createCampaign(fd: FormData) {
  await requirePermission("distribution.manage");
  const name = z.string().trim().min(2).max(100).parse(fd.get("name"));
  await prisma.campaign.create({ data: { name, goal: String(fd.get("goal") ?? "").slice(0, 300) || null, utmCampaign: slugify(name) } });
  revalidatePath("/admin/distribution");
}

export async function deleteDraftContent(id: string) {
  const { item } = await canEdit(id);
  if (item.status === "PUBLISHED") throw new Error("Archive published content instead of deleting it.");
  await prisma.contentItem.delete({ where: { id } });
  revalidatePath("/pro/studio");
  redirect("/pro/studio");
}

export async function assistContent(task: string, text: string): Promise<{ ok: boolean; text: string }> {
  const viewer = await requireViewer();
  enforceRateLimit(`assist:${viewer.id}`, 30, 60 * 60_000);
  const { assist } = await import("@/lib/ai/assist");
  const t = z.enum(["summary", "chapters", "captions", "clips", "article", "translate_hi"]).parse(task);
  const out = await assist(t, z.string().min(20, "Add some content first.").max(20000).parse(text));
  if (out == null) return { ok: false, text: "AI assistance needs an AI provider key (for example OPENAI_API_KEY) to be configured by an administrator. Nothing was generated." };
  return { ok: true, text: out };
}
