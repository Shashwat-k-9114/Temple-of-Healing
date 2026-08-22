import type { TimeAvailable } from "@/lib/intake/schema";

/** Extracts the largest minute figure mentioned in a duration/frequency sentence, best-effort. */
export function estimateMaxSessionMinutes(durationFrequency: string): number | null {
  const matches = [...durationFrequency.matchAll(/(\d+)(?:\s*[–-]\s*(\d+))?\s*minutes?/gi)];
  if (matches.length === 0) return null;
  let max = 0;
  for (const m of matches) {
    const high = m[2] ? Number(m[2]) : Number(m[1]);
    if (high > max) max = high;
  }
  return max || null;
}

const BUCKET_MAX_MINUTES: Record<TimeAvailable, number> = {
  "under-20": 20,
  "20-45": 45,
  "45-90": 90,
  "90-plus": Infinity,
};

/** 1 = fits comfortably, 0.5 = a stretch, 0 = clearly too long for the time the user has. */
export function timeFitScore(durationFrequency: string, timeAvailable: TimeAvailable | undefined): number {
  if (!timeAvailable) return 0.75;
  const estimated = estimateMaxSessionMinutes(durationFrequency);
  if (estimated == null) return 0.75;
  const budget = BUCKET_MAX_MINUTES[timeAvailable];
  if (estimated <= budget) return 1;
  if (estimated <= budget * 1.5) return 0.5;
  return 0;
}
