"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { getViewer, audit } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { applyTechniqueImport, type ImportReport } from "@/lib/content/apply-import";
import { enforceRateLimit } from "@/lib/rate-limit";
import techniques from "@content/generated/techniques.json";
import importReport from "@content/generated/import-report.json";

async function requireAdmin() {
  // Capability-based: super-admins and EDITOR staff hold "techniques.edit".
  const session = await auth();
  if (!session) throw new Error("Admin access required.");
  const viewer = await getViewer();
  if (!viewer || !viewer.permissions.has("techniques.edit")) throw new Error("Admin access required.");
  return { user: { id: viewer.id } };
}

export async function toggleTechniquePublishState(techniqueId: string) {
  const session = await requireAdmin();
  enforceRateLimit(`admin:toggle-publish:${session.user.id}`, 60, 60 * 60_000);
  const technique = await prisma.technique.findUniqueOrThrow({ where: { id: techniqueId } });
  await prisma.technique.update({
    where: { id: techniqueId },
    data: { publishState: technique.publishState === "PUBLISHED" ? "DRAFT" : "PUBLISHED" },
  });
  await prisma.editorialReview.create({ data: { techniqueId, reviewerId: session.user.id, action: technique.publishState === "PUBLISHED" ? "unpublished" : "published" } });
  await audit(session.user.id, "technique.publish_toggled", "Technique", techniqueId);
  revalidatePath("/admin");
  revalidatePath("/library");
}

export async function runContentImport() {
  const session = await requireAdmin();
  enforceRateLimit(`admin:run-import:${session.user.id}`, 5, 60 * 60_000);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result = await applyTechniqueImport(techniques as any, importReport as ImportReport, session.user.id);
  revalidatePath("/admin");
  revalidatePath("/admin/import");
  revalidatePath("/library");
  return result;
}
