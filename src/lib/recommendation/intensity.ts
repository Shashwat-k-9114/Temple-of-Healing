/**
 * Deterministic, keyword-based intensity estimate for a technique. This is a
 * wellness-planning heuristic (gentle/moderate/intensive), not a clinical
 * classification — it exists so the recommendation engine and library filters
 * can reason about session intensity even though the source guide doesn't
 * label it explicitly. Every technique still shows its own verbatim
 * "what to expect" text so a user isn't relying on this label alone.
 */

export type IntensityLevel = "gentle" | "moderate" | "intensive";

const INTENSIVE_KEYWORDS = ["vigorous", "intense", "fasting", "purge", "detox", "cleanse", "deep tissue", "strong pressure", "enema"];
const GENTLE_KEYWORDS = ["gentle", "passive", "relax", "light touch", "quiet", "calm", "restful", "meditat"];

export function estimateIntensity(haystackParts: string[]): IntensityLevel {
  const haystack = haystackParts.join(" \n ").toLowerCase();
  const intensiveHits = INTENSIVE_KEYWORDS.filter((k) => haystack.includes(k)).length;
  const gentleHits = GENTLE_KEYWORDS.filter((k) => haystack.includes(k)).length;

  if (intensiveHits > gentleHits && intensiveHits > 0) return "intensive";
  if (gentleHits > 0) return "gentle";
  return "moderate";
}
