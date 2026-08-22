"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { applyTechniqueImport, type ImportReport } from "@/lib/content/apply-import";
import techniques from "@content/generated/techniques.json";
import importReport from "@content/generated/import-report.json";

async function requireAdmin() {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") throw new Error("Admin access required.");
  return session;
}

export async function toggleTechniquePublishState(techniqueId: string) {
  await requireAdmin();
  const technique = await prisma.technique.findUniqueOrThrow({ where: { id: techniqueId } });
  await prisma.technique.update({
    where: { id: techniqueId },
    data: { publishState: technique.publishState === "PUBLISHED" ? "DRAFT" : "PUBLISHED" },
  });
  revalidatePath("/admin");
  revalidatePath("/library");
}

export async function runContentImport() {
  const session = await requireAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result = await applyTechniqueImport(techniques as any, importReport as ImportReport, session.user.id);
  revalidatePath("/admin");
  revalidatePath("/admin/import");
  revalidatePath("/library");
  return result;
}
