import type { IntakeAnswers } from "@/lib/intake/schema";
import { estimateIntensity, type IntensityLevel } from "./intensity";
import { timeFitScore } from "./duration";
import { matchCautions, type CautionMatch } from "./caution-matching";

export const ENGINE_VERSION = "rules-v1";

export interface RecommendationTechniqueInput {
  id: string;
  slug: string;
  name: string;
  category: "physical" | "mental" | "emotional_spiritual";
  tags: string[];
  precautions: string[];
  durationFrequency: string;
  overview: string;
  howItWorks: string;
  methodSteps: string[];
  whatToExpect: string;
}

export interface ScoreFactor {
  factor: string;
  weight: number;
  contribution: number; // normalized 0..1
  explanation: string;
}

export interface RecommendationResult {
  techniqueId: string;
  slug: string;
  name: string;
  rank: number;
  score: number; // 0..100
  factors: ScoreFactor[];
  cautionMatches: CautionMatch[];
  estimatedIntensity: IntensityLevel;
}

const WEIGHTS = {
  goalMatch: 40,
  categoryPreference: 10,
  touchComfort: 15,
  timeFit: 10,
  intensity: 15,
  spiritualOpenness: 10,
} as const;

function scoreGoalMatch(goals: string[], tags: string[]): ScoreFactor {
  const goalSet = new Set(goals);
  const matched = tags.filter((t) => goalSet.has(t));
  const contribution = goals.length === 0 ? 0.5 : Math.min(1, matched.length / goals.length);
  return {
    factor: "goal-match",
    weight: WEIGHTS.goalMatch,
    contribution,
    explanation:
      matched.length > 0
        ? `Matches ${matched.length} of your ${goals.length} selected goal(s): ${matched.join(", ")}.`
        : "No direct overlap with your selected goals.",
  };
}

function scoreCategoryPreference(preferredCategories: string[], category: string): ScoreFactor {
  if (preferredCategories.length === 0) {
    return {
      factor: "category-preference",
      weight: WEIGHTS.categoryPreference,
      contribution: 0.75,
      explanation: "No category preference stated.",
    };
  }
  const contribution = preferredCategories.includes(category) ? 1 : 0.4;
  return {
    factor: "category-preference",
    weight: WEIGHTS.categoryPreference,
    contribution,
    explanation: contribution === 1 ? "In one of your preferred categories." : "Outside your stated category preference.",
  };
}

function scoreTouchComfort(touchComfort: IntakeAnswers["touchComfort"], tags: string[]): ScoreFactor {
  const isHandsOn = tags.includes("sensory-touch");
  let contribution = 0.85;
  let explanation = "No touch preference stated.";
  switch (touchComfort) {
    case "none":
      contribution = isHandsOn ? 0.1 : 1;
      explanation = isHandsOn ? "Involves hands-on touch, which you said you'd rather avoid." : "Does not involve physical touch.";
      break;
    case "light-touch":
      contribution = isHandsOn ? 0.6 : 1;
      explanation = isHandsOn ? "Involves more touch than 'light touch only'." : "Compatible with a light-touch preference.";
      break;
    case "hands-on":
      contribution = isHandsOn ? 1 : 0.6;
      explanation = isHandsOn ? "Hands-on, matching your comfort with touch." : "Little to no physical touch involved.";
      break;
    case "no-preference":
    case undefined:
      contribution = 0.85;
      explanation = "No strong touch preference stated.";
      break;
  }
  return { factor: "touch-comfort", weight: WEIGHTS.touchComfort, contribution, explanation };
}

function scoreTimeFit(timeAvailable: IntakeAnswers["timeAvailable"], durationFrequency: string): ScoreFactor {
  const contribution = timeFitScore(durationFrequency, timeAvailable);
  return {
    factor: "time-fit",
    weight: WEIGHTS.timeFit,
    contribution,
    explanation:
      contribution === 1
        ? "Fits comfortably within the time you have available."
        : contribution === 0
          ? "Typically takes longer than the time you have available."
          : "Might be a bit of a stretch for the time you have available.",
  };
}

function scoreIntensity(intensity: IntakeAnswers["intensity"], estimated: IntensityLevel): ScoreFactor {
  if (!intensity || intensity === "no-preference") {
    return { factor: "intensity", weight: WEIGHTS.intensity, contribution: 0.85, explanation: "No intensity preference stated." };
  }
  const order: IntensityLevel[] = ["gentle", "moderate", "intensive"];
  const distance = Math.abs(order.indexOf(intensity as IntensityLevel) - order.indexOf(estimated));
  const contribution = distance === 0 ? 1 : distance === 1 ? 0.5 : 0.1;
  return {
    factor: "intensity",
    weight: WEIGHTS.intensity,
    contribution,
    explanation: `Estimated to be ${estimated} intensity; you asked for ${intensity}.`,
  };
}

function scoreSpiritualOpenness(openness: number | undefined, category: string): ScoreFactor {
  if (category !== "emotional_spiritual") {
    return {
      factor: "spiritual-openness",
      weight: WEIGHTS.spiritualOpenness,
      contribution: 0.85,
      explanation: "Not a spiritually-framed technique.",
    };
  }
  if (openness == null) {
    return {
      factor: "spiritual-openness",
      weight: WEIGHTS.spiritualOpenness,
      contribution: 0.7,
      explanation: "No spiritual-openness preference stated.",
    };
  }
  const normalized = (openness - 1) / 4;
  const contribution = 0.3 + 0.7 * normalized;
  return {
    factor: "spiritual-openness",
    weight: WEIGHTS.spiritualOpenness,
    contribution,
    explanation: `Spiritually-framed technique; you rated your openness ${openness}/5.`,
  };
}

export function scoreTechnique(preferences: IntakeAnswers, technique: RecommendationTechniqueInput): Omit<RecommendationResult, "rank"> {
  const estimatedIntensity = estimateIntensity([
    technique.overview,
    technique.howItWorks,
    technique.whatToExpect,
    technique.methodSteps.join(" "),
  ]);

  const factors: ScoreFactor[] = [
    scoreGoalMatch(preferences.goals, technique.tags),
    scoreCategoryPreference(preferences.preferredCategories, technique.category),
    scoreTouchComfort(preferences.touchComfort, technique.tags),
    scoreTimeFit(preferences.timeAvailable, technique.durationFrequency),
    scoreIntensity(preferences.intensity, estimatedIntensity),
    scoreSpiritualOpenness(preferences.spiritualOpenness, technique.category),
  ];

  const rawScore = factors.reduce((sum, f) => sum + f.weight * f.contribution, 0);
  const cautionMatches = matchCautions(technique.precautions, preferences.cautionFlags);
  const cautionPenalty = Math.pow(0.85, cautionMatches.length);
  const score = Math.round(rawScore * cautionPenalty * 10) / 10;

  if (cautionMatches.length > 0) {
    factors.push({
      factor: "caution-adjustment",
      weight: 0,
      contribution: cautionPenalty,
      explanation: `${cautionMatches.length} of your flagged caution(s) appear in this technique's own precautions — score reduced and flagged prominently, not hidden.`,
    });
  }

  return {
    techniqueId: technique.id,
    slug: technique.slug,
    name: technique.name,
    score,
    factors,
    cautionMatches,
    estimatedIntensity,
  };
}

export interface RankOptions {
  /** Hard-remove techniques whose precautions match a user-flagged caution, instead of just penalizing + flagging. Opt-in, user-controlled. */
  excludeCautionMatches?: boolean;
  limit?: number;
}

export function rankTechniques(
  preferences: IntakeAnswers,
  techniques: RecommendationTechniqueInput[],
  options: RankOptions = {}
): RecommendationResult[] {
  let scored = techniques.map((t) => scoreTechnique(preferences, t));

  if (options.excludeCautionMatches) {
    scored = scored.filter((s) => s.cautionMatches.length === 0);
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const aGoalMatch = a.factors.find((f) => f.factor === "goal-match")?.contribution ?? 0;
    const bGoalMatch = b.factors.find((f) => f.factor === "goal-match")?.contribution ?? 0;
    if (bGoalMatch !== aGoalMatch) return bGoalMatch - aGoalMatch;
    return a.name.localeCompare(b.name);
  });

  const limited = options.limit ? scored.slice(0, options.limit) : scored;
  return limited.map((s, i) => ({ ...s, rank: i + 1 }));
}
