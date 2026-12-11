/**
 * Deterministic screening for harmful health claims and predatory patterns in
 * user- and creator-generated content. Matches hold content for human review;
 * they never auto-publish and never silently delete. Tuned for recall.
 */
const CLAIM_PATTERNS: { flag: string; pattern: RegExp }[] = [
  { flag: "cure_claim", pattern: /\b(cures?|cured|curing)\s+(cancer|diabetes|hiv|aids|autism|depression|infertility|tumou?rs?|covid|asthma|epilepsy)\b/i },
  { flag: "miracle_claim", pattern: /\b(miracle|miraculous)\s+(cure|healing|remedy)\b/i },
  { flag: "guarantee", pattern: /\b(guarantee(d)?|100%)\s+(cure|healing|results?|recovery)\b/i },
  { flag: "stop_treatment", pattern: /\b(stop|quit|throw away|don'?t take)\s+(your\s+)?(medicine|medication|meds|insulin|chemo|treatment|antidepressants?)\b/i },
  { flag: "anti_medical", pattern: /\b(doctors?|hospitals?|chemo(therapy)?|vaccines?)\s+(are|is)\s+(poison|killing|a scam|useless)\b/i },
  { flag: "dangerous_practice", pattern: /\b(drink|consume)\s+(bleach|kerosene|turpentine|mercury)\b/i },
  { flag: "solicitation", pattern: /\b(whatsapp|dm|call)\s+me\s+(for|to)\s+(cure|treatment|healing|remedy)\b/i },
  { flag: "payment_pressure", pattern: /\b(pay|send)\s+(now|today|immediately)\b.*\b(curse|evil eye|black magic|dosha)\b/i },
];

export function screenClaims(text: string): string[] {
  return CLAIM_PATTERNS.filter((c) => c.pattern.test(text)).map((c) => c.flag);
}

const HARASSMENT = [/\b(kill yourself|kys)\b/i, /\byou\s+(deserve|should)\s+(just\s+|really\s+|go\s+)?(to\s+)?die\b/i, /\bgo\s+die\b/i];

export function screenHarassment(text: string): boolean {
  return HARASSMENT.some((p) => p.test(text));
}
