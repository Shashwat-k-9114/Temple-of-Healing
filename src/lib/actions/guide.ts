"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireViewer } from "@/lib/authz";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleGuideMessage, type GuideReply } from "@/lib/ai/pipeline";

const Input = z.object({ conversationId: z.string().nullable(), text: z.string().trim().min(1).max(2000), language: z.enum(["en", "hi"]).default("en") });

export async function sendGuideMessage(input: unknown): Promise<GuideReply & { conversationId: string }> {
  const viewer = await requireViewer();
  enforceRateLimit(`guide:${viewer.id}`, 30, 10 * 60_000);
  const { conversationId, text, language } = Input.parse(input);
  let id = conversationId;
  if (id) {
    const c = await prisma.aiConversation.findUnique({ where: { id }, select: { userId: true } });
    if (!c || c.userId !== viewer.id) throw new Error("Conversation not found.");
  } else {
    id = (await prisma.aiConversation.create({ data: { userId: viewer.id, language } })).id;
  }
  const reply = await handleGuideMessage({ viewerId: viewer.id, conversationId: id, text, language });
  revalidatePath("/guide");
  return { ...reply, conversationId: id };
}

export async function deleteConversation(id: string) {
  const viewer = await requireViewer();
  await prisma.aiConversation.deleteMany({ where: { id, userId: viewer.id } });
  revalidatePath("/guide");
}

export async function renameConversation(id: string, title: string) {
  const viewer = await requireViewer();
  const t = z.string().trim().min(1).max(80).parse(title);
  await prisma.aiConversation.updateMany({ where: { id, userId: viewer.id }, data: { title: t } });
  revalidatePath("/guide");
}
