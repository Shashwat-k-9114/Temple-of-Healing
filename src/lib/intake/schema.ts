import { z } from "zod";

/**
 * Guided discovery intake. Every field is either required-but-low-stakes
 * (goals, so we have something to recommend against) or explicitly optional.
 * Birth date/time/place and gender are NOT here — those are collected later,
 * only if a user opts into a specific tradition/reading that uses them, with
 * an explanation of why shown first. See src/lib/intake/steps.ts.
 */

export const WellnessGoal = z.enum([
  "stress-relief",
  "anxiety",
  "sleep",
  "pain-relief",
  "digestion",
  "energy-vitality",
  "emotional-release",
  "clarity",
  "chronic-support",
  "respiratory",
  "skin-health",
  "immune-support",
  "spiritual-growth",
  "self-discovery",
  "relationships",
  "trauma-support",
  "detox",
  "posture-movement",
  "weight-management",
]);
export type WellnessGoal = z.infer<typeof WellnessGoal>;

export const DesiredExperience = z.enum([
  "hands-on-bodywork",
  "quiet-reflective-practice",
  "guided-conversation",
  "ritual-or-ceremony",
  "practical-technique-to-learn",
]);
export type DesiredExperience = z.infer<typeof DesiredExperience>;

export const TimeAvailable = z.enum(["under-20", "20-45", "45-90", "90-plus"]);
export type TimeAvailable = z.infer<typeof TimeAvailable>;

export const TouchComfort = z.enum(["none", "light-touch", "hands-on", "no-preference"]);
export type TouchComfort = z.infer<typeof TouchComfort>;

export const Intensity = z.enum(["gentle", "moderate", "intensive", "no-preference"]);
export type Intensity = z.infer<typeof Intensity>;

export const CautionFlag = z.enum([
  "pregnancy",
  "heart-condition",
  "epilepsy-seizure",
  "recent-surgery",
  "severe-mental-illness",
  "skin-condition-or-open-wound",
  "blood-clotting-disorder-or-medication",
]);
export type CautionFlag = z.infer<typeof CautionFlag>;

export const IntakeAnswersSchema = z.object({
  name: z.string().trim().max(80).optional(),
  goals: z.array(WellnessGoal).min(1, "Choose at least one goal so we have something to work with."),
  whatYoureCarrying: z.string().trim().max(1000).optional(),
  desiredExperience: DesiredExperience.optional(),
  timeAvailable: TimeAvailable.optional(),
  touchComfort: TouchComfort.optional(),
  intensity: Intensity.optional(),
  spiritualOpenness: z.number().int().min(1).max(5).optional(),
  accessibilityNeeds: z.string().trim().max(500).optional(),
  cautionFlags: z.array(CautionFlag).default([]),
  preferredCategories: z.array(z.enum(["physical", "mental", "emotional_spiritual"])).default([]),
});
export type IntakeAnswers = z.infer<typeof IntakeAnswersSchema>;

export const PartialIntakeAnswersSchema = IntakeAnswersSchema.partial({ goals: true }).extend({
  goals: z.array(WellnessGoal).default([]),
});
export type PartialIntakeAnswers = z.infer<typeof PartialIntakeAnswersSchema>;

export function emptyIntakeAnswers(): PartialIntakeAnswers {
  return { goals: [], cautionFlags: [], preferredCategories: [] };
}
