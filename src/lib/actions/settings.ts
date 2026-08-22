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

export async function deleteAccount() {
  const session = await auth();
  if (!session) throw new Error("You must be signed in.");

  const mediaAssets = await prisma.mediaAsset.findMany({ where: { userId: session.user.id } });
  for (const asset of mediaAssets) {
    if (asset.adapter === "LOCAL_DEV") deleteLocalMedia(asset.storagePath);
    else await deleteBlobMedia(asset.storagePath).catch(() => {});
  }

  await prisma.user.delete({ where: { id: session.user.id } });
  await signOut({ redirectTo: "/" });
}
