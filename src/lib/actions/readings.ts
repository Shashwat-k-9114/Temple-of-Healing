"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { storeMedia, deleteLocalMedia, deleteBlobMedia } from "@/lib/storage/media";
import { enforceRateLimit } from "@/lib/rate-limit";

const KIND_TO_CONSENT = {
  VOICE_REFERENCE: "VOICE_UPLOAD",
  FACE_REFERENCE: "FACE_REFERENCE_UPLOAD",
  PALM_REFERENCE: "PALM_REFERENCE_UPLOAD",
} as const;

type ReadingKind = keyof typeof KIND_TO_CONSENT;

export async function uploadReadingMedia(kind: ReadingKind, formData: FormData) {
  const session = await auth();
  if (!session) throw new Error("You must be signed in.");

  enforceRateLimit(`upload:reading:${session.user.id}`, 20, 60 * 60_000);

  const consented = formData.get("consent") === "on";
  if (!consented) throw new Error("Consent is required before uploading.");

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) throw new Error("No file provided.");

  const stored = await storeMedia(session.user.id, file);

  await prisma.$transaction([
    prisma.consentRecord.create({
      data: { userId: session.user.id, type: KIND_TO_CONSENT[kind], granted: true },
    }),
    prisma.mediaAsset.create({
      data: {
        userId: session.user.id,
        kind,
        storagePath: stored.storagePath,
        adapter: stored.adapter,
        mimeType: file.type,
        byteSize: file.size,
      },
    }),
  ]);

  revalidatePath("/readings");
}

export async function deleteReadingMedia(assetId: string) {
  const session = await auth();
  if (!session) throw new Error("You must be signed in.");

  const asset = await prisma.mediaAsset.findUnique({ where: { id: assetId } });
  if (!asset || asset.userId !== session.user.id) throw new Error("Not found.");

  if (asset.adapter === "LOCAL_DEV") deleteLocalMedia(asset.storagePath);
  else await deleteBlobMedia(asset.storagePath);

  await prisma.mediaAsset.delete({ where: { id: assetId } });
  revalidatePath("/readings");
}
