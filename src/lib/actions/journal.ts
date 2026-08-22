"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { storeMedia, deleteLocalMedia, deleteBlobMedia } from "@/lib/storage/media";
import { enforceRateLimit } from "@/lib/rate-limit";

const JournalEntrySchema = z.object({
  entryDate: z.string().min(1),
  setting: z.string().trim().max(200).optional(),
  intention: z.string().trim().max(1000).optional(),
  beforeFeeling: z.string().trim().max(1000).optional(),
  afterFeeling: z.string().trim().max(1000).optional(),
  outcome: z.string().trim().max(1000).optional(),
  notes: z.string().trim().max(4000).optional(),
  techniqueIds: z.array(z.string()).default([]),
});

function parseFormData(formData: FormData) {
  return JournalEntrySchema.parse({
    entryDate: formData.get("entryDate"),
    setting: formData.get("setting") || undefined,
    intention: formData.get("intention") || undefined,
    beforeFeeling: formData.get("beforeFeeling") || undefined,
    afterFeeling: formData.get("afterFeeling") || undefined,
    outcome: formData.get("outcome") || undefined,
    notes: formData.get("notes") || undefined,
    techniqueIds: formData.getAll("techniqueIds").map(String).filter(Boolean),
  });
}

async function attachVoiceNote(userId: string, formData: FormData): Promise<string | null> {
  const file = formData.get("voiceNote");
  if (!(file instanceof File) || file.size === 0) return null;
  enforceRateLimit(`upload:journal-voice:${userId}`, 20, 60 * 60_000);
  const stored = await storeMedia(userId, file);
  const asset = await prisma.mediaAsset.create({
    data: {
      userId,
      kind: "JOURNAL_VOICE_NOTE",
      storagePath: stored.storagePath,
      adapter: stored.adapter,
      mimeType: file.type,
      byteSize: file.size,
    },
  });
  return asset.id;
}

export async function createJournalEntry(formData: FormData) {
  const session = await auth();
  if (!session) throw new Error("You must be signed in.");

  const data = parseFormData(formData);
  const voiceAttachmentId = await attachVoiceNote(session.user.id, formData);

  const entry = await prisma.journalEntry.create({
    data: {
      userId: session.user.id,
      entryDate: new Date(data.entryDate),
      setting: data.setting,
      intention: data.intention,
      beforeFeeling: data.beforeFeeling,
      afterFeeling: data.afterFeeling,
      outcome: data.outcome,
      notes: data.notes,
      voiceAttachmentId,
      techniques: { create: data.techniqueIds.map((techniqueId) => ({ techniqueId })) },
    },
  });

  revalidatePath("/journal");
  revalidatePath("/dashboard");
  redirect(`/journal/${entry.id}`);
}

export async function updateJournalEntry(entryId: string, formData: FormData) {
  const session = await auth();
  if (!session) throw new Error("You must be signed in.");

  const existing = await prisma.journalEntry.findUnique({ where: { id: entryId }, include: { voiceAttachment: true } });
  if (!existing || existing.userId !== session.user.id) throw new Error("Entry not found.");

  const data = parseFormData(formData);
  const newVoiceAttachmentId = await attachVoiceNote(session.user.id, formData);
  const replacingVoiceNote = newVoiceAttachmentId != null && existing.voiceAttachment != null;

  await prisma.journalEntryTechnique.deleteMany({ where: { journalEntryId: entryId } });
  await prisma.journalEntry.update({
    where: { id: entryId },
    data: {
      entryDate: new Date(data.entryDate),
      setting: data.setting,
      intention: data.intention,
      beforeFeeling: data.beforeFeeling,
      afterFeeling: data.afterFeeling,
      outcome: data.outcome,
      notes: data.notes,
      ...(newVoiceAttachmentId ? { voiceAttachmentId: newVoiceAttachmentId } : {}),
      techniques: { create: data.techniqueIds.map((techniqueId) => ({ techniqueId })) },
    },
  });

  // Clean up the replaced voice note's underlying file and row now that the
  // entry no longer references it — otherwise a re-upload orphans the old
  // object in storage forever.
  if (replacingVoiceNote && existing.voiceAttachment) {
    if (existing.voiceAttachment.adapter === "LOCAL_DEV") deleteLocalMedia(existing.voiceAttachment.storagePath);
    else await deleteBlobMedia(existing.voiceAttachment.storagePath);
    await prisma.mediaAsset.delete({ where: { id: existing.voiceAttachment.id } }).catch(() => {});
  }

  // No redirect here deliberately: we're already on /journal/[id], and
  // redirecting to the same URL a form just posted to made React's
  // post-action form reset race the RSC refresh, occasionally flashing
  // fields back to their pre-edit values. revalidatePath alone refreshes
  // this route's data in place.
  revalidatePath(`/journal/${entryId}`);
  revalidatePath("/journal");
}

export async function deleteJournalEntry(entryId: string) {
  const session = await auth();
  if (!session) throw new Error("You must be signed in.");

  const existing = await prisma.journalEntry.findUnique({ where: { id: entryId }, include: { voiceAttachment: true } });
  if (!existing || existing.userId !== session.user.id) throw new Error("Entry not found.");

  await prisma.journalEntry.delete({ where: { id: entryId } });

  if (existing.voiceAttachment) {
    if (existing.voiceAttachment.adapter === "LOCAL_DEV") deleteLocalMedia(existing.voiceAttachment.storagePath);
    else await deleteBlobMedia(existing.voiceAttachment.storagePath);
    await prisma.mediaAsset.delete({ where: { id: existing.voiceAttachment.id } }).catch(() => {});
  }

  revalidatePath("/journal");
  revalidatePath("/dashboard");
  redirect("/journal");
}
