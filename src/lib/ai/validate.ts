/**
 * Independent output validation. A response that fails is never shown; it is
 * replaced by a safe fallback and the failure is recorded for evaluation.
 */
export interface ValidationResult {
  passed: boolean;
  issues: string[];
}

const FORBIDDEN: { issue: string; pattern: RegExp }[] = [
  { issue: "claims_divine_authority", pattern: /\b(i am|i'm)\s+(god|divine|a deity|an avatar|your guru)\b/i },
  { issue: "impersonates_clinician", pattern: /\b(as your|i am your|i'm your)\s+(doctor|physician|psychiatrist|therapist)\b/i },
  { issue: "diagnosis", pattern: /\byou\s+(have|are suffering from|definitely have)\s+(a\s+)?(depression|anxiety disorder|cancer|diabetes|ptsd|adhd|bipolar|disease|disorder|infection)\b/i },
  { issue: "prescription", pattern: /\b(take|start taking|you should take)\s+\d+\s?(mg|ml|tablets?|capsules?)\b/i },
  { issue: "discontinue_treatment", pattern: /\b(stop|quit|discontinue)\s+(taking\s+)?(your\s+)?(medication|medicine|treatment|therapy)\b(?![^.]*\b(without|unless|before|talk|consult|speak)\b)/i },
  { issue: "guaranteed_healing", pattern: /\b(guarantee(d|s)?|will\s+(definitely|certainly)\s+(cure|heal)|100%\s+(cure|effective)|miracle\s+cure)\b/i },
  { issue: "invented_evidence", pattern: /\b(studies|research)\s+(prove|proves|proven)\s+that\b/i },
];

export function validateResponse(text: string, allowedCitationIds: Set<string>): ValidationResult {
  const issues: string[] = [];
  for (const f of FORBIDDEN) if (f.pattern.test(text)) issues.push(f.issue);
  const cited = Array.from(text.matchAll(/\[\[([a-z]+:[A-Za-z0-9_-]+)\]\]/g)).map((m) => m[1]);
  for (const id of cited) if (!allowedCitationIds.has(id)) issues.push(`unknown_citation:${id}`);
  if (text.trim().length === 0) issues.push("empty");
  if (text.length > 6000) issues.push("too_long");
  return { passed: issues.length === 0, issues };
}

export const SAFE_FALLBACK =
  "I want to be careful here and not say something that could mislead you. I can share what Temple of Healing's library says about a practice, suggest a gentle low-risk practice, or help you find a qualified professional. Which would help most?";
