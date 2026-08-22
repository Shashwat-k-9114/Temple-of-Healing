/**
 * Lightweight, deterministic keyword screen for emergency warning signs in the
 * free-text "what you're carrying" field. This is NOT a diagnostic tool — it
 * exists purely to interrupt the guided flow with urgent-care language and a
 * pause, rather than silently continuing into wellness recommendations when
 * someone describes something that needs a doctor or emergency services now.
 */

const EMERGENCY_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /suicidal|kill myself|end my life|want to die/i, label: "thoughts of suicide or self-harm" },
  { pattern: /chest pain|can'?t breathe|difficulty breathing/i, label: "chest pain or breathing difficulty" },
  { pattern: /severe bleeding|won'?t stop bleeding/i, label: "severe or uncontrolled bleeding" },
  { pattern: /overdose|poison(ed|ing)/i, label: "possible overdose or poisoning" },
  { pattern: /stroke|face drooping|slurred speech/i, label: "possible stroke symptoms" },
  { pattern: /severe allergic reaction|anaphyla/i, label: "possible severe allergic reaction" },
];

export interface EmergencyScreenResult {
  triggered: boolean;
  matchedLabels: string[];
}

export function screenForEmergencyLanguage(freeText: string | undefined | null): EmergencyScreenResult {
  if (!freeText) return { triggered: false, matchedLabels: [] };
  const matchedLabels = EMERGENCY_PATTERNS.filter((p) => p.pattern.test(freeText)).map((p) => p.label);
  return { triggered: matchedLabels.length > 0, matchedLabels };
}

export const EMERGENCY_MESSAGE =
  "What you've described may need urgent attention. This guide cannot help with medical emergencies. If you or someone else is in immediate danger, please contact local emergency services right away, or a crisis line if this concerns thoughts of self-harm. You're welcome to continue exploring this guide once you're safe.";
