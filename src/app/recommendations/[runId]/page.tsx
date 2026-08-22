import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { categoryToSlug } from "@/lib/content/techniques";
import { CATEGORY_LABELS } from "@content/schema/technique";
import { SaveTechniqueButton } from "@/components/save-technique-button";

export const metadata: Metadata = { title: "Your recommendations" };

interface ScoreFactor {
  factor: string;
  weight: number;
  contribution: number;
  explanation: string;
}

export default async function RecommendationsPage({ params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params;
  const session = await auth();
  if (!session) notFound();

  const run = await prisma.recommendationRun.findUnique({
    where: { id: runId },
    include: {
      reasons: {
        orderBy: { rank: "asc" },
        include: { technique: { include: { tags: { include: { tag: true } } } } },
      },
    },
  });

  if (!run || run.userId !== session.user.id) notFound();

  const existingPathItems = await prisma.pathItem.findMany({ where: { userId: session.user.id } });
  const pathStatusByTechnique = new Map(existingPathItems.map((p) => [p.techniqueId, p.status]));

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass-600">Guided discovery results</p>
      <h1 className="mt-2 font-display text-3xl text-ink-900">Techniques that may fit what you&apos;re looking for</h1>
      <p className="mt-3 max-w-2xl text-ink-500">
        This ranking comes from a transparent, rules-based match against your answers — not a diagnosis, and not a guarantee. Read each
        technique&apos;s own precautions before trying it, especially anything flagged below.
      </p>
      <p className="mt-1 text-xs font-mono text-ink-400">
        Engine: {run.engineVersion} · Generated {run.createdAt.toLocaleDateString()}
      </p>

      <ol className="mt-8 space-y-6">
        {run.reasons.map((reason) => {
          const technique = reason.technique;
          const factors = reason.factors as unknown as ScoreFactor[];
          const cautionFlags = reason.cautionFlags as unknown as string[];
          const topFactors = factors.filter((f) => f.weight > 0).sort((a, b) => b.weight * b.contribution - a.weight * a.contribution);

          return (
            <li key={reason.id} className="rounded-lg border border-[var(--color-line)] bg-parchment-50 p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="font-mono text-xs uppercase tracking-wide text-brass-600">
                    #{reason.rank} · {CATEGORY_LABELS[categoryToSlug(technique.category)]}
                  </span>
                  <h2 className="mt-1 font-display text-2xl text-ink-900">
                    <Link href={`/library/${technique.slug}`} className="hover:text-brass-600">
                      {technique.name}
                    </Link>
                  </h2>
                </div>
                <span className="shrink-0 font-mono text-xs text-ink-400">Match score: {Math.round(reason.score)}/100</span>
              </div>

              {cautionFlags.length > 0 && (
                <div className="mt-4 rounded-md border border-ember-500/40 bg-ember-500/5 p-3 text-sm text-ember-600">
                  <strong>Worth reading first:</strong> {cautionFlags.join("; ")} — flagged from this technique&apos;s own precautions based
                  on what you told us.
                </div>
              )}

              <div className="mt-4">
                <h3 className="font-mono text-xs uppercase tracking-wide text-ink-400">Why this may fit</h3>
                <ul className="mt-2 space-y-1 text-sm text-ink-700">
                  {topFactors.slice(0, 3).map((f) => (
                    <li key={f.factor}>{f.explanation}</li>
                  ))}
                </ul>
              </div>

              <p className="mt-4 text-sm text-ink-500">{technique.whatToExpect}</p>

              <div className="mt-5 flex items-center gap-3">
                <SaveTechniqueButton
                  techniqueId={technique.id}
                  isSignedIn={true}
                  initialStatus={pathStatusByTechnique.get(technique.id) ?? null}
                />
                <Link href={`/library/${technique.slug}`} className="text-sm font-medium text-teal-600 hover:underline">
                  Read the full entry →
                </Link>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-10 text-center">
        <Link href="/guided" className="text-sm font-medium text-ink-500 hover:text-ink-900">
          Start a new guided discovery
        </Link>
      </div>
    </div>
  );
}
