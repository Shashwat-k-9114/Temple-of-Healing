"use server";

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { IntakeAnswersSchema, PartialIntakeAnswersSchema, type PartialIntakeAnswers } from "@/lib/intake/schema";
import { rankTechniques, ENGINE_VERSION, type RecommendationTechniqueInput } from "@/lib/recommendation/engine";
import { categoryToSlug } from "@/lib/content/techniques";

export async function saveIntakeDraft(
  intakeId: string | null,
  answers: PartialIntakeAnswers,
  currentStep: number
): Promise<{ intakeId: string }> {
  const session = await auth();
  if (!session) return { intakeId: intakeId ?? "" };

  const parsed = PartialIntakeAnswersSchema.parse(answers);

  if (intakeId) {
    const existing = await prisma.guidedIntake.findUnique({ where: { id: intakeId } });
    if (existing && existing.userId === session.user.id && existing.status === "IN_PROGRESS") {
      await prisma.guidedIntake.update({ where: { id: intakeId }, data: { answers: parsed, currentStep } });
      return { intakeId };
    }
  }

  const created = await prisma.guidedIntake.create({
    data: { userId: session.user.id, answers: parsed, currentStep, status: "IN_PROGRESS" },
  });
  return { intakeId: created.id };
}

async function buildRecommendationInputs(): Promise<RecommendationTechniqueInput[]> {
  const rows = await prisma.technique.findMany({
    where: { publishState: "PUBLISHED" },
    include: { tags: { include: { tag: { select: { slug: true } } } } },
  });
  return rows.map((t) => ({
    id: t.id,
    slug: t.slug,
    name: t.name,
    category: categoryToSlug(t.category),
    tags: t.tags.map((x) => x.tag.slug),
    precautions: t.precautions as string[],
    durationFrequency: t.durationFrequency,
    overview: t.overview,
    howItWorks: t.howItWorks,
    methodSteps: t.methodSteps as string[],
    whatToExpect: t.whatToExpect,
  }));
}

export async function submitIntakeAndGetRecommendations(
  intakeId: string | null,
  rawAnswers: PartialIntakeAnswers
): Promise<{ runId: string }> {
  const session = await auth();
  if (!session) {
    redirect("/sign-in?callbackUrl=/guided");
  }

  const answers = IntakeAnswersSchema.parse(rawAnswers);

  const intake = intakeId
    ? await prisma.guidedIntake.update({
        where: { id: intakeId },
        data: { answers, status: "SUBMITTED" },
      })
    : await prisma.guidedIntake.create({
        data: { userId: session.user.id, answers, status: "SUBMITTED", currentStep: 999 },
      });

  const techniques = await buildRecommendationInputs();
  const results = rankTechniques(answers, techniques, { limit: 12 });
  const contentVersion = techniques.length > 0 ? "seeded" : "empty";

  const run = await prisma.recommendationRun.create({
    data: {
      userId: session.user.id,
      guidedIntakeId: intake.id,
      engineVersion: ENGINE_VERSION,
      contentVersion,
      reasons: {
        create: results.map((r) => ({
          technique: { connect: { id: r.techniqueId } },
          rank: r.rank,
          score: r.score,
          factors: JSON.parse(JSON.stringify(r.factors)),
          cautionFlags: r.cautionMatches.map((c) => c.label),
        })),
      },
    },
  });

  redirect(`/recommendations/${run.id}`);
}
