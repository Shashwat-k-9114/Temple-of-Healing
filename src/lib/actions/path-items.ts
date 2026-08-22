"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const StatusSchema = z.enum(["PLANNED", "TRIED", "PAUSED", "COMPLETED"]);

export async function setPathItemStatus(techniqueId: string, status: z.infer<typeof StatusSchema>) {
  const session = await auth();
  if (!session) throw new Error("You must be signed in to save a technique to your path.");

  const parsedStatus = StatusSchema.parse(status);
  const technique = await prisma.technique.findUnique({ where: { id: techniqueId }, select: { id: true, slug: true } });
  if (!technique) throw new Error("Technique not found.");

  const maxOrder = await prisma.pathItem.aggregate({ where: { userId: session.user.id }, _max: { order: true } });

  await prisma.pathItem.upsert({
    where: { userId_techniqueId: { userId: session.user.id, techniqueId } },
    update: { status: parsedStatus },
    create: { userId: session.user.id, techniqueId, status: parsedStatus, order: (maxOrder._max.order ?? 0) + 1 },
  });

  revalidatePath(`/library/${technique.slug}`);
  revalidatePath("/dashboard");
}

export async function removePathItem(techniqueId: string) {
  const session = await auth();
  if (!session) throw new Error("You must be signed in.");

  const technique = await prisma.technique.findUnique({ where: { id: techniqueId }, select: { slug: true } });
  await prisma.pathItem.deleteMany({ where: { userId: session.user.id, techniqueId } });

  if (technique) revalidatePath(`/library/${technique.slug}`);
  revalidatePath("/dashboard");
}

export async function updatePathItemDetails(techniqueId: string, data: { intention?: string; frequency?: string }) {
  const session = await auth();
  if (!session) throw new Error("You must be signed in.");

  await prisma.pathItem.update({
    where: { userId_techniqueId: { userId: session.user.id, techniqueId } },
    data: { intention: data.intention, frequency: data.frequency },
  });
  revalidatePath("/dashboard");
}

export async function reorderPathItems(orderedTechniqueIds: string[]) {
  const session = await auth();
  if (!session) throw new Error("You must be signed in.");

  await prisma.$transaction(
    orderedTechniqueIds.map((techniqueId, index) =>
      prisma.pathItem.update({
        where: { userId_techniqueId: { userId: session.user.id, techniqueId } },
        data: { order: index },
      })
    )
  );
  revalidatePath("/dashboard");
}
