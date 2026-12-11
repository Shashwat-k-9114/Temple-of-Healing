import { prisma } from "@/lib/prisma";
import type { HealingCategory as DbHealingCategory, Technique as DbTechnique, TechniqueFAQ as DbTechniqueFAQ } from "@prisma/client";

export type HealingCategorySlug = "physical" | "mental" | "emotional_spiritual";

export function categoryToSlug(category: DbHealingCategory): HealingCategorySlug {
  if (category === "PHYSICAL") return "physical";
  if (category === "MENTAL") return "mental";
  return "emotional_spiritual";
}

export interface TechniqueSummary {
  id: string;
  slug: string;
  name: string;
  category: HealingCategorySlug;
  origin: string;
  overview: string;
  durationFrequency: string;
  tags: string[];
  touchLevel: "hands-on" | "no-touch";
  evidenceLevel?: string;
  supervisionRequired?: boolean;
}

export interface TechniqueDetail extends TechniqueSummary {
  symptoms: string[];
  causes: string[];
  howItWorks: string;
  methodSteps: string[];
  effects: string[];
  whatToExpect: string;
  precautions: string[];
  faqs: { question: string; answer: string }[];
  evidenceStatus: string;
  sourceParagraphRange: [number, number];
  sourceVersion: string;
}

type TechniqueWithRelations = DbTechnique & {
  faqItems: DbTechniqueFAQ[];
  tags: { tag: { slug: string } }[];
};

function toSummary(t: TechniqueWithRelations): TechniqueSummary {
  const tags = t.tags.map((x) => x.tag.slug);
  return {
    id: t.id,
    slug: t.slug,
    name: t.name,
    category: categoryToSlug(t.category),
    origin: t.origin,
    overview: t.overview,
    durationFrequency: t.durationFrequency,
    tags,
    touchLevel: tags.includes("sensory-touch") ? "hands-on" : "no-touch",
    evidenceLevel: t.evidenceLevel,
    supervisionRequired: t.supervisionRequired,
  };
}

function toDetail(t: TechniqueWithRelations): TechniqueDetail {
  return {
    ...toSummary(t),
    symptoms: t.symptoms as string[],
    causes: t.causes as string[],
    howItWorks: t.howItWorks,
    methodSteps: t.methodSteps as string[],
    effects: t.effects as string[],
    whatToExpect: t.whatToExpect,
    precautions: t.precautions as string[],
    faqs: t.faqItems.sort((a, b) => a.order - b.order).map((f) => ({ question: f.question, answer: f.answer })),
    evidenceStatus: t.evidenceStatus,
    sourceParagraphRange: [t.sourceParagraphFrom, t.sourceParagraphTo],
    sourceVersion: t.sourceVersion,
  };
}

const include = {
  faqItems: true,
  tags: { include: { tag: { select: { slug: true } } } },
} as const;

export async function listPublishedTechniques(): Promise<TechniqueSummary[]> {
  const rows = await prisma.technique.findMany({
    where: { publishState: "PUBLISHED" },
    orderBy: { sourceSequence: "asc" },
    include,
  });
  return rows.map(toSummary);
}

export async function getTechniqueBySlug(slug: string): Promise<TechniqueDetail | null> {
  const row = await prisma.technique.findUnique({ where: { slug }, include });
  if (!row || row.publishState !== "PUBLISHED") return null;
  return toDetail(row);
}

export async function getRelatedTechniques(technique: TechniqueSummary, limit = 3): Promise<TechniqueSummary[]> {
  if (technique.tags.length === 0) {
    const rows = await prisma.technique.findMany({
      where: {
        publishState: "PUBLISHED",
        category: technique.category === "physical" ? "PHYSICAL" : technique.category === "mental" ? "MENTAL" : "EMOTIONAL_SPIRITUAL",
        NOT: { id: technique.id },
      },
      take: limit,
      include,
    });
    return rows.map(toSummary);
  }
  const rows = await prisma.technique.findMany({
    where: {
      publishState: "PUBLISHED",
      NOT: { id: technique.id },
      tags: { some: { tag: { slug: { in: technique.tags } } } },
    },
    include,
    take: limit * 3,
  });
  return rows
    .map(toSummary)
    .sort((a, b) => b.tags.filter((t) => technique.tags.includes(t)).length - a.tags.filter((t) => technique.tags.includes(t)).length)
    .slice(0, limit);
}

export async function listAllTagsInUse(): Promise<{ slug: string; label: string }[]> {
  const tags = await prisma.techniqueTag.findMany({
    where: { techniques: { some: { technique: { publishState: "PUBLISHED" } } } },
    orderBy: { label: "asc" },
  });
  return tags.map((t) => ({ slug: t.slug, label: t.label }));
}
