import { prisma } from "@/lib/prisma";
import { TAG_LABELS } from "@/lib/content/tags";
import { TechniqueListSchema, type Technique } from "@content/schema/technique";

export interface ImportReport {
  generatedAt: string;
  sourceDocument: string;
  sourceVersion: string;
  totalTechniques: number;
  categoryCounts: Record<string, number>;
  expectedCategoryCounts: Record<string, number>;
  appendixEntriesParsed: number;
  errors: string[];
  warnings: string[];
  status: "PASSED" | "FAILED";
}

function toDbCategory(category: string) {
  if (category === "physical") return "PHYSICAL" as const;
  if (category === "mental") return "MENTAL" as const;
  return "EMOTIONAL_SPIRITUAL" as const;
}

export interface ImportDiffEntry {
  slug: string;
  name: string;
  kind: "added" | "changed" | "unchanged" | "removed";
}

/** Compares generated content against what's currently in the DB, without writing anything. */
export async function diffTechniqueImport(techniques: Technique[]): Promise<ImportDiffEntry[]> {
  const existing = await prisma.technique.findMany({ select: { slug: true, name: true, sourceVersion: true } });
  const existingBySlug = new Map(existing.map((t) => [t.slug, t]));
  const incomingSlugs = new Set(techniques.map((t) => t.slug));

  const diff: ImportDiffEntry[] = [];
  for (const t of techniques) {
    const current = existingBySlug.get(t.slug);
    if (!current) diff.push({ slug: t.slug, name: t.name, kind: "added" });
    else if (current.sourceVersion !== t.sourceVersion || current.name !== t.name)
      diff.push({ slug: t.slug, name: t.name, kind: "changed" });
    else diff.push({ slug: t.slug, name: t.name, kind: "unchanged" });
  }
  for (const e of existing) {
    if (!incomingSlugs.has(e.slug)) diff.push({ slug: e.slug, name: e.name, kind: "removed" });
  }
  return diff;
}

/**
 * Upserts validated technique content into the database and records a
 * ContentImport audit row. Used by both the CLI seed script (prisma/seed.ts)
 * and the admin import-review page — one code path, two entry points.
 */
export async function applyTechniqueImport(techniques: Technique[], report: ImportReport, importedByUserId?: string) {
  const parsed = TechniqueListSchema.safeParse(techniques);
  if (!parsed.success) {
    throw new Error(`Refusing to import: schema validation failed (${parsed.error.issues.length} issue(s)).`);
  }
  if (parsed.data.length !== 67) {
    throw new Error(`Refusing to import: expected 67 techniques, found ${parsed.data.length}.`);
  }

  const allTagSlugs = new Set<string>();
  for (const t of parsed.data) for (const tag of t.tags) allTagSlugs.add(tag);
  for (const slug of allTagSlugs) {
    await prisma.techniqueTag.upsert({
      where: { slug },
      update: { label: TAG_LABELS[slug] ?? slug },
      create: { slug, label: TAG_LABELS[slug] ?? slug },
    });
  }

  for (const t of parsed.data) {
    const technique = await prisma.technique.upsert({
      where: { slug: t.slug },
      update: {
        sourceSequence: t.sourceSequence,
        name: t.name,
        category: toDbCategory(t.category),
        origin: t.origin,
        overview: t.overview,
        symptoms: t.symptoms,
        causes: t.causes,
        howItWorks: t.howItWorks,
        methodSteps: t.methodSteps,
        effects: t.effects,
        whatToExpect: t.whatToExpect,
        durationFrequency: t.durationFrequency,
        precautions: t.precautions,
        evidenceStatus: t.evidenceStatus,
        publishState: t.publishState === "published" ? "PUBLISHED" : "DRAFT",
        sourceDocument: t.sourceDocument,
        sourceVersion: t.sourceVersion,
        sourceParagraphFrom: t.sourceParagraphRange[0],
        sourceParagraphTo: t.sourceParagraphRange[1],
        importNotes: t.importNotes,
      },
      create: {
        slug: t.slug,
        sourceSequence: t.sourceSequence,
        name: t.name,
        category: toDbCategory(t.category),
        origin: t.origin,
        overview: t.overview,
        symptoms: t.symptoms,
        causes: t.causes,
        howItWorks: t.howItWorks,
        methodSteps: t.methodSteps,
        effects: t.effects,
        whatToExpect: t.whatToExpect,
        durationFrequency: t.durationFrequency,
        precautions: t.precautions,
        evidenceStatus: t.evidenceStatus,
        publishState: t.publishState === "published" ? "PUBLISHED" : "DRAFT",
        sourceDocument: t.sourceDocument,
        sourceVersion: t.sourceVersion,
        sourceParagraphFrom: t.sourceParagraphRange[0],
        sourceParagraphTo: t.sourceParagraphRange[1],
        importNotes: t.importNotes,
      },
    });

    await prisma.techniqueFAQ.deleteMany({ where: { techniqueId: technique.id } });
    await prisma.techniqueFAQ.createMany({
      data: t.faqs.map((faq, i) => ({ techniqueId: technique.id, order: i, question: faq.question, answer: faq.answer })),
    });

    await prisma.techniqueTagOnTechnique.deleteMany({ where: { techniqueId: technique.id } });
    if (t.tags.length > 0) {
      const tagRows = await prisma.techniqueTag.findMany({ where: { slug: { in: t.tags } } });
      await prisma.techniqueTagOnTechnique.createMany({
        data: tagRows.map((tag) => ({ techniqueId: technique.id, tagId: tag.id })),
      });
    }
  }

  await prisma.contentImport.create({
    data: {
      userId: importedByUserId,
      sourceDocument: report.sourceDocument,
      sourceVersion: report.sourceVersion,
      status: report.status,
      totalTechniques: report.totalTechniques,
      categoryCounts: report.categoryCounts,
      errors: report.errors,
      warnings: report.warnings,
      reportJson: JSON.parse(JSON.stringify(report)),
    },
  });

  return { count: parsed.data.length };
}
