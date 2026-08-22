import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { GuidedWizard } from "@/components/guided-wizard";
import { emptyIntakeAnswers, PartialIntakeAnswersSchema } from "@/lib/intake/schema";

export const metadata: Metadata = { title: "Guided Discovery" };

export default async function GuidedPage({ searchParams }: { searchParams: Promise<{ resume?: string }> }) {
  const { resume } = await searchParams;
  const session = await auth();

  let initialAnswers = emptyIntakeAnswers();
  let initialStep = 0;
  let intakeId: string | null = null;

  if (session) {
    const existing = resume
      ? await prisma.guidedIntake.findFirst({ where: { id: resume, userId: session.user.id, status: "IN_PROGRESS" } })
      : await prisma.guidedIntake.findFirst({ where: { userId: session.user.id, status: "IN_PROGRESS" }, orderBy: { updatedAt: "desc" } });

    if (existing) {
      const parsed = PartialIntakeAnswersSchema.safeParse(existing.answers);
      if (parsed.success) initialAnswers = parsed.data;
      initialStep = existing.currentStep;
      intakeId = existing.id;
    }
  }

  return (
    <div>
      <div className="border-b border-[var(--color-line)] bg-parchment-50 py-6 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass-600">Guided discovery</p>
        <h1 className="mt-1 font-display text-2xl text-ink-900">A few questions, at your pace</h1>
      </div>
      <GuidedWizard initialAnswers={initialAnswers} initialStep={initialStep} intakeId={intakeId} isSignedIn={Boolean(session)} />
    </div>
  );
}
