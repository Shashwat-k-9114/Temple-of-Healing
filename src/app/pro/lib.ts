import { redirect } from "next/navigation";
import { getViewer } from "@/lib/authz";
import { prisma } from "@/lib/prisma";

export async function requireExpert() {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in?callbackUrl=/pro");
  const expert = await prisma.expertProfile.findUnique({ where: { userId: viewer.id } });
  if (!expert) redirect("/pro/apply");
  return { viewer, expert };
}
