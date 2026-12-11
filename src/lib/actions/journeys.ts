"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireViewer } from "@/lib/authz";
import { hasEntitlement } from "@/lib/commerce/entitlements";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function enrollInJourney(journeyId: string, preferredTime?: string) {
  const viewer = await requireViewer();
  enforceRateLimit(`journey:enroll:${viewer.id}`, 30, 60 * 60_000);
  const journey = await prisma.journey.findUnique({ where: { id: journeyId } });
  if (!journey || !journey.published) throw new Error("Journey not found.");
  if (journey.premium && !(await hasEntitlement(viewer.id, "premium_journeys"))) throw new Error("This journey is part of Temple Plus.");
  const time = z.enum(["morning", "afternoon", "evening"]).optional().parse(preferredTime || undefined);
  await prisma.journeyEnrollment.upsert({
    where: { userId_journeyId: { userId: viewer.id, journeyId } },
    create: { userId: viewer.id, journeyId, preferredTime: time },
    update: { pausedAt: null, preferredTime: time },
  });
  revalidatePath(`/journeys/${journey.slug}`);
  revalidatePath("/today");
}

export async function pauseJourney(journeyId: string, paused: boolean) {
  const viewer = await requireViewer();
  await prisma.journeyEnrollment.updateMany({ where: { userId: viewer.id, journeyId }, data: { pausedAt: paused ? new Date() : null } });
  const j = await prisma.journey.findUnique({ where: { id: journeyId }, select: { slug: true } });
  if (j) revalidatePath(`/journeys/${j.slug}`);
  revalidatePath("/today");
}

export async function leaveJourney(journeyId: string) {
  const viewer = await requireViewer();
  await prisma.journeyEnrollment.deleteMany({ where: { userId: viewer.id, journeyId } });
  const j = await prisma.journey.findUnique({ where: { id: journeyId }, select: { slug: true } });
  if (j) revalidatePath(`/journeys/${j.slug}`);
  revalidatePath("/today");
}

const DaySchema = z.object({ dayId: z.string().min(1), reflection: z.string().trim().max(4000).optional() });

/** Completing a day records the optional reflection privately on the enrollment (never public). */
export async function completeJourneyDay(formData: FormData) {
  const viewer = await requireViewer();
  const { dayId, reflection } = DaySchema.parse({ dayId: formData.get("dayId"), reflection: formData.get("reflection") || undefined });
  const day = await prisma.journeyDay.findUnique({ where: { id: dayId }, include: { journey: true } });
  if (!day) throw new Error("Day not found.");
  const enrollment = await prisma.journeyEnrollment.findUnique({ where: { userId_journeyId: { userId: viewer.id, journeyId: day.journeyId } } });
  if (!enrollment) throw new Error("Join this journey first.");
  await prisma.journeyDayCompletion.upsert({
    where: { enrollmentId_dayId: { enrollmentId: enrollment.id, dayId } },
    create: { enrollmentId: enrollment.id, dayId, reflection },
    update: { reflection },
  });
  const [total, done] = await Promise.all([
    prisma.journeyDay.count({ where: { journeyId: day.journeyId } }),
    prisma.journeyDayCompletion.count({ where: { enrollmentId: enrollment.id } }),
  ]);
  if (done >= total && !enrollment.completedAt) await prisma.journeyEnrollment.update({ where: { id: enrollment.id }, data: { completedAt: new Date() } });
  revalidatePath(`/journeys/${day.journey.slug}`);
  revalidatePath("/today");
}
