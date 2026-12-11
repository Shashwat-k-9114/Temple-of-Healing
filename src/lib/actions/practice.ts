"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getViewer, requireViewer } from "@/lib/authz";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function startPracticeSession(practiceId: string, journeyDayId?: string | null) {
  const viewer = await getViewer();
  if (!viewer) return { sessionId: null }; // anonymous practice is welcome; nothing is recorded
  enforceRateLimit(`practice:start:${viewer.id}`, 120, 60 * 60_000);
  const practice = await prisma.practice.findUnique({ where: { id: practiceId }, select: { id: true, published: true } });
  if (!practice?.published) throw new Error("Practice not found.");
  const s = await prisma.practiceSession.create({ data: { userId: viewer.id, practiceId, journeyDayId: journeyDayId ?? null } });
  return { sessionId: s.id };
}

const CompleteSchema = z.object({
  sessionId: z.string().min(1),
  secondsPracticed: z.number().int().min(0).max(4 * 3600),
  completed: z.boolean(),
  helpfulness: z.number().int().min(1).max(5).optional(),
});

/** Records progress; if the session belongs to a journey day the user is enrolled in, marks that day complete. */
export async function finishPracticeSession(input: unknown) {
  const viewer = await requireViewer();
  const data = CompleteSchema.parse(input);
  const s = await prisma.practiceSession.findUnique({ where: { id: data.sessionId } });
  if (!s || s.userId !== viewer.id) throw new Error("Session not found.");
  await prisma.practiceSession.update({
    where: { id: s.id },
    data: { secondsPracticed: data.secondsPracticed, completedAt: data.completed ? new Date() : null, helpfulness: data.helpfulness ?? s.helpfulness },
  });
  if (data.completed && s.journeyDayId) {
    const day = await prisma.journeyDay.findUnique({ where: { id: s.journeyDayId } });
    if (day) {
      const enrollment = await prisma.journeyEnrollment.findUnique({ where: { userId_journeyId: { userId: viewer.id, journeyId: day.journeyId } } });
      if (enrollment) {
        await prisma.journeyDayCompletion.upsert({
          where: { enrollmentId_dayId: { enrollmentId: enrollment.id, dayId: day.id } },
          create: { enrollmentId: enrollment.id, dayId: day.id },
          update: {},
        });
        const [total, done] = await Promise.all([
          prisma.journeyDay.count({ where: { journeyId: day.journeyId } }),
          prisma.journeyDayCompletion.count({ where: { enrollmentId: enrollment.id } }),
        ]);
        if (done >= total && !enrollment.completedAt) {
          await prisma.journeyEnrollment.update({ where: { id: enrollment.id }, data: { completedAt: new Date() } });
        }
      }
    }
  }
  revalidatePath("/today");
  revalidatePath("/you");
  return { ok: true };
}

export async function rateSession(sessionId: string, helpfulness: number) {
  const viewer = await requireViewer();
  const h = z.number().int().min(1).max(5).parse(helpfulness);
  await prisma.practiceSession.updateMany({ where: { id: sessionId, userId: viewer.id }, data: { helpfulness: h } });
  return { ok: true };
}
