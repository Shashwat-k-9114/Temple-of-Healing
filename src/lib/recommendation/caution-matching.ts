import type { CautionFlag } from "@/lib/intake/schema";
import { CAUTION_FLAG_LABELS } from "@/lib/intake/steps";

/**
 * Maps each user-declared caution to keyword substrings we look for in a
 * technique's OWN precautions text. We never invent a new contraindication —
 * we only surface what the source guide already says, matched against what
 * the user told us about themselves.
 */
const CAUTION_KEYWORDS: Record<CautionFlag, string[]> = {
  pregnancy: ["pregnan"],
  "heart-condition": ["heart", "cardiac", "blood pressure"],
  "epilepsy-seizure": ["epilep", "seizure"],
  "recent-surgery": ["surgery", "surgical", "recent injury", "fracture"],
  "severe-mental-illness": ["psychosis", "schizophrenia", "severe mental", "dissociat"],
  "skin-condition-or-open-wound": ["open wound", "skin infection", "broken skin"],
  "blood-clotting-disorder-or-medication": ["blood thinner", "clotting", "anticoagulant"],
};

export interface CautionMatch {
  flag: CautionFlag;
  label: string;
  matchedPrecaution: string;
}

export function matchCautions(precautions: string[], userFlags: CautionFlag[]): CautionMatch[] {
  const matches: CautionMatch[] = [];
  const haystackByPrecaution = precautions.map((p) => ({ text: p, lower: p.toLowerCase() }));
  for (const flag of userFlags) {
    const keywords = CAUTION_KEYWORDS[flag];
    const hit = haystackByPrecaution.find((p) => keywords.some((k) => p.lower.includes(k)));
    if (hit) {
      matches.push({ flag, label: CAUTION_FLAG_LABELS[flag], matchedPrecaution: hit.text });
    }
  }
  return matches;
}
