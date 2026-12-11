/**
 * Deterministic, explainable curation for Temple Today. No engagement
 * optimisation: suggestions come from time of day, stated reasons, available
 * time and (optionally) today's self-reported mood. Each suggestion carries a
 * human-readable reason.
 */
import type { DayPart } from "@/lib/i18n/server";

export interface PracticeLite {
  id: string;
  slug: string;
  title: string;
  kind: string;
  durationSec: number;
  premium: boolean;
  atmosphere: string;
}

export interface CurateInput {
  part: DayPart;
  reasons: string[];
  minutes?: number;
  mood?: number;
  familiarity?: string;
  daySeed: number; // e.g. day-of-year, to vary gently day to day
}

const PART_KINDS: Record<DayPart, string[]> = {
  morning: ["MINDFULNESS", "MOVEMENT", "BREATHING", "MEDITATION"],
  afternoon: ["BREATHING", "GROUNDING", "MINDFULNESS", "MEDITATION"],
  evening: ["RELAXATION", "GRATITUDE", "REFLECTION", "SLEEP", "BREATHING"],
  night: ["SLEEP", "RELAXATION", "BREATHING"],
};

const REASON_KINDS: Record<string, string[]> = {
  stress: ["BREATHING", "GROUNDING", "RELAXATION"],
  sleep: ["SLEEP", "RELAXATION"],
  focus: ["MINDFULNESS", "MEDITATION", "BREATHING"],
  emotions: ["MEDITATION", "REFLECTION", "MINDFULNESS"],
  body: ["MOVEMENT", "RELAXATION", "GROUNDING"],
  difficult_time: ["GROUNDING", "MEDITATION", "BREATHING"],
  spiritual: ["SILENT", "MEDITATION", "REFLECTION"],
  traditions: ["MEDITATION", "BREATHING"],
};

const REASON_LABEL: Record<string, string> = {
  stress: "you mentioned everyday stress",
  sleep: "you'd like better rest",
  focus: "you're looking for clarity",
  emotions: "you're exploring your emotions",
  body: "you'd like to feel at home in your body",
  difficult_time: "you're going through a difficult time",
  spiritual: "you're drawn to spiritual exploration",
  traditions: "you're curious about traditions",
};

export interface Scored<T> {
  item: T;
  score: number;
  reason: string;
}

export function scorePractice(p: PracticeLite, input: CurateInput): Scored<PracticeLite> {
  let score = 0;
  let reason = "";
  const partIdx = PART_KINDS[input.part].indexOf(p.kind);
  if (partIdx >= 0) {
    score += 30 - partIdx * 5;
    reason = `Suited to the ${input.part === "night" ? "late hours" : input.part}`;
  }
  for (const r of input.reasons) {
    if (REASON_KINDS[r]?.includes(p.kind)) {
      score += 25;
      reason = `Because ${REASON_LABEL[r] ?? "of what you shared"}`;
      break;
    }
  }
  const minutes = Math.round(p.durationSec / 60);
  if (input.minutes) {
    if (minutes <= input.minutes) score += 15;
    else score -= Math.min(30, (minutes - input.minutes) * 2);
  }
  if (input.mood && input.mood <= 2 && ["GROUNDING", "BREATHING", "RELAXATION"].includes(p.kind)) {
    score += 20;
    reason = "Something gentle for a heavy day";
  }
  if (input.familiarity === "new" && p.kind === "SILENT") score -= 25;
  if (input.familiarity === "experienced" && p.kind === "SILENT") score += 8;
  if (p.premium) score -= 4; // never hide premium, but prefer what everyone can open
  score += ((input.daySeed * 7 + p.slug.length * 13) % 9) / 3; // gentle daily variation, deterministic
  return { item: p, score, reason: reason || "A good place to begin" };
}

export function curatePractices(practices: PracticeLite[], input: CurateInput, count = 4): Scored<PracticeLite>[] {
  return practices
    .map((p) => scorePractice(p, input))
    .sort((a, b) => b.score - a.score || a.item.slug.localeCompare(b.item.slug))
    .slice(0, count);
}

const PROMPTS: Record<DayPart, string[]> = {
  morning: [
    "What would make today feel well spent?",
    "What do you want to bring to the people you meet today?",
    "Which small thing could you do slowly today?",
    "What are you carrying into today that you could set down?",
  ],
  afternoon: [
    "Where in your body are you holding the morning?",
    "What has gone better than you expected today?",
    "What would a kinder pace look like for the rest of the day?",
    "What needs your attention — and what can wait?",
  ],
  evening: [
    "What are three good things from today, however small?",
    "What did today ask of you?",
    "What would you like to leave in today, rather than take into tomorrow?",
    "When did you feel most like yourself today?",
  ],
  night: ["What can be finished for now?", "What would help you rest a little more easily?", "What is one thing you can let tomorrow hold?"],
};

export function reflectionPrompt(part: DayPart, daySeed: number): string {
  const list = PROMPTS[part];
  return list[daySeed % list.length];
}

export function dayOfYear(d = new Date()): number {
  const start = Date.UTC(d.getUTCFullYear(), 0, 0);
  return Math.floor((d.getTime() - start) / 86_400_000);
}
