"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteLocalMedia, deleteBlobMedia } from "@/lib/storage/media";

const ProfileSchema = z.object({
  displayName: z.string().trim().max(80).optional(),
  accessibilityNeeds: z.string().trim().max(500).optional(),
  reducedMotion: z.boolean().default(false),
  preferredContactComfort: z.enum(["NONE", "LIGHT_TOUCH", "HANDS_ON", "NO_PREFERENCE"]),
  preferredIntensity: z.enum(["GENTLE", "MODERATE", "INTENSIVE", "NO_PREFERENCE"]),
});

export async function updateProfile(formData: FormData) {
  const session = await auth();
  if (!session) throw new Error("You must be signed in.");

  const data = ProfileSchema.parse({
    displayName: formData.get("displayName") || undefined,
    accessibilityNeeds: formData.get("accessibilityNeeds") || undefined,
    reducedMotion: formData.get("reducedMotion") === "on",
    preferredContactComfort: formData.get("preferredContactComfort"),
    preferredIntensity: formData.get("preferredIntensity"),
  });

  await prisma.userProfile.upsert({
    where: { userId: session.user.id },
    update: data,
    create: { userId: session.user.id, ...data },
  });

  revalidatePath("/settings");
}

/**
 * Account deletion. Personal wellbeing data (journal, check-ins, AI
 * conversations and memory, practice history, media, posts) is always erased.
 * If the account has records the business is legally obliged to retain
 * (payments/invoices) or that other people depend on (an expert's past
 * consultations, published content), the account is anonymised instead of
 * hard-deleted: identifying fields are scrubbed and sign-in is impossible.
 */
export async function deleteAccount() {
  const session = await auth();
  if (!session) throw new Error("You must be signed in.");
  const userId = session.user.id;

  const mediaAssets = await prisma.mediaAsset.findMany({ where: { userId } });
  for (const asset of mediaAssets) {
    if (asset.adapter === "LOCAL_DEV") deleteLocalMedia(asset.storagePath);
    else await deleteBlobMedia(asset.storagePath).catch(() => {});
  }

  const [payments, authored, expert] = await Promise.all([
    prisma.payment.count({ where: { userId } }),
    prisma.contentItem.count({ where: { authorId: userId } }),
    prisma.expertProfile.findUnique({ where: { userId }, include: { _count: { select: { bookings: true, payouts: true } } } }),
  ]);
  const mustRetain = payments > 0 || authored > 0 || (expert && (expert._count.bookings > 0 || expert._count.payouts > 0));

  if (!mustRetain) {
    await prisma.user.delete({ where: { id: userId } });
  } else {
    await prisma.$transaction([
      prisma.journalEntry.deleteMany({ where: { userId } }),
      prisma.journalCollection.deleteMany({ where: { userId } }),
      prisma.moodCheckIn.deleteMany({ where: { userId } }),
      prisma.aiConversation.deleteMany({ where: { userId } }),
      prisma.aiMemory.deleteMany({ where: { userId } }),
      prisma.practiceSession.deleteMany({ where: { userId } }),
      prisma.journeyEnrollment.deleteMany({ where: { userId } }),
      prisma.favorite.deleteMany({ where: { userId } }),
      prisma.post.deleteMany({ where: { authorId: userId } }),
      prisma.comment.deleteMany({ where: { authorId: userId } }),
      prisma.follow.deleteMany({ where: { followerId: userId } }),
      prisma.notification.deleteMany({ where: { userId } }),
      prisma.mediaAsset.deleteMany({ where: { userId } }),
      prisma.userProfile.deleteMany({ where: { userId } }),
      prisma.guidedIntake.deleteMany({ where: { userId } }),
      prisma.pathItem.deleteMany({ where: { userId } }),
      prisma.account.deleteMany({ where: { userId } }),
      prisma.session.deleteMany({ where: { userId } }),
      prisma.staffRoleAssignment.deleteMany({ where: { userId } }),
      prisma.expertProfile.updateMany({ where: { userId }, data: { status: "SUSPENDED", displayName: "Former expert", bio: "", photoUrl: null, introVideoUrl: null, statusReason: "Account deleted by owner" } }),
      prisma.user.update({ where: { id: userId }, data: { email: `deleted-${userId}@deleted.invalid`, name: null, image: null, handle: null, deletedAt: new Date() } }),
    ]);
  }
  await signOut({ redirectTo: "/" });
}

export async function setAiMemory(enabled: boolean) {
  const session = await auth();
  if (!session) throw new Error("You must be signed in.");
  await prisma.userProfile.upsert({ where: { userId: session.user.id }, create: { userId: session.user.id, aiMemoryEnabled: enabled }, update: { aiMemoryEnabled: enabled } });
  await prisma.consentRecord.create({ data: { userId: session.user.id, type: "AI_MEMORY", granted: enabled, ...(enabled ? {} : { revokedAt: new Date() }) } });
  if (!enabled) await prisma.aiMemory.deleteMany({ where: { userId: session.user.id } });
  revalidatePath("/you/privacy");
}

export async function addAiMemory(formData: FormData) {
  const session = await auth();
  if (!session) throw new Error("You must be signed in.");
  const content = z.string().trim().min(2).max(300).parse(formData.get("content"));
  const profile = await prisma.userProfile.findUnique({ where: { userId: session.user.id } });
  if (!profile?.aiMemoryEnabled) throw new Error("Turn on Guide memory first.");
  if ((await prisma.aiMemory.count({ where: { userId: session.user.id } })) >= 20) throw new Error("You can keep up to 20 notes.");
  await prisma.aiMemory.create({ data: { userId: session.user.id, content } });
  revalidatePath("/you/privacy");
}

export async function deleteAiMemory(id: string) {
  const session = await auth();
  if (!session) throw new Error("You must be signed in.");
  await prisma.aiMemory.deleteMany({ where: { id, userId: session.user.id } });
  revalidatePath("/you/privacy");
}

export async function deleteAllConversations() {
  const session = await auth();
  if (!session) throw new Error("You must be signed in.");
  await prisma.aiConversation.deleteMany({ where: { userId: session.user.id } });
  revalidatePath("/guide");
  revalidatePath("/you/privacy");
}
