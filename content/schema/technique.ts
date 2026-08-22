import { z } from "zod";

/**
 * Canonical technique schema. This is the single source of truth for the shape
 * of a technique record anywhere in the app (ingestion output, seed data,
 * Prisma-backed API responses, and UI props all conform to this).
 *
 * Content values are extracted from Alternative_Healing_Techniques_Guide_Final_67.docx
 * by scripts/ingest/parse-docx.ts. Nothing here should be hand-authored except the
 * enums/labels themselves.
 */

export const HealingCategory = z.enum(["physical", "mental", "emotional_spiritual"]);
export type HealingCategory = z.infer<typeof HealingCategory>;

export const CATEGORY_LABELS: Record<HealingCategory, string> = {
  physical: "Physical Healing",
  mental: "Mental Healing",
  emotional_spiritual: "Emotional & Spiritual Healing",
};

export const CATEGORY_EXPECTED_COUNTS: Record<HealingCategory, number> = {
  physical: 22,
  mental: 10,
  emotional_spiritual: 35,
};

/**
 * We deliberately do NOT infer per-technique clinical validation from source text.
 * Every technique gets the same evidence posture, matching the guide's own central
 * disclaimer: descriptions reflect traditional/practitioner claims, not clinical proof.
 * Per-technique nuance (e.g. "some herbs have been studied") lives in that technique's
 * own FAQ answers, verbatim from the source, rather than as an invented classification.
 */
export const EvidenceStatus = z.literal("traditional_practitioner_reported");
export type EvidenceStatus = z.infer<typeof EvidenceStatus>;

export const PublishState = z.enum(["draft", "published"]);
export type PublishState = z.infer<typeof PublishState>;

export const TechniqueFaqSchema = z.object({
  question: z.string().min(1),
  answer: z.string().min(1),
});
export type TechniqueFaq = z.infer<typeof TechniqueFaqSchema>;

export const TechniqueSchema = z.object({
  slug: z.string().min(1),
  sourceSequence: z.number().int().min(1).max(67),
  name: z.string().min(1),
  category: HealingCategory,

  origin: z.string().min(1),
  overview: z.string().min(1),
  symptoms: z.array(z.string().min(1)).min(1),
  causes: z.array(z.string().min(1)).min(1),
  howItWorks: z.string().min(1),
  methodSteps: z.array(z.string().min(1)).min(1),
  effects: z.array(z.string().min(1)).min(1),
  whatToExpect: z.string().min(1),
  durationFrequency: z.string().min(1),
  precautions: z.array(z.string().min(1)).min(1),
  faqs: z.array(TechniqueFaqSchema).min(1),

  tags: z.array(z.string().min(1)),
  evidenceStatus: EvidenceStatus,
  publishState: PublishState,

  sourceDocument: z.literal("Alternative_Healing_Techniques_Guide_Final_67.docx"),
  sourceVersion: z.string().min(1),
  sourceParagraphRange: z.tuple([z.number().int(), z.number().int()]),

  /** Data-quality notes surfaced during ingestion (e.g. mislabeled inline category). Not shown to end users by default. */
  importNotes: z.array(z.string()),
});
export type Technique = z.infer<typeof TechniqueSchema>;

export const TechniqueListSchema = z.array(TechniqueSchema);

export const CENTRAL_DISCLAIMER =
  "Effects and claims described reflect traditional and practitioner perspectives, not clinically proven medical outcomes. This is educational information, not medical advice.";

export const GUIDE_INTRO_DISCLAIMER =
  "This guide consolidates all 75 items from the source technique list into 67 unique entries (8 exact duplicates in the source were merged into single entries; 2 unclear source terms were given best-guess interpretations, flagged in their entries). Effects described reflect traditional and practitioner claims, not clinically proven medical outcomes. This guide is for educational purposes and is not a substitute for professional medical advice.";
