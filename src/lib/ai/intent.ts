/** Deterministic, inspectable intent classification used to route retrieval and tools. */
export type Intent =
  | "explain_technique"
  | "evidence_question"
  | "find_practice"
  | "find_expert"
  | "journey"
  | "reflect"
  | "sleep"
  | "stress"
  | "general";

const RULES: { intent: Intent; pattern: RegExp }[] = [
  { intent: "evidence_question", pattern: /\b(evidence|research|studies|scientific|proven|does it (really )?work|placebo)\b/i },
  { intent: "find_expert", pattern: /\b(expert|therapist|psycholog|counsell?or|doctor|practitioner|teacher|consult|book (a|an)? ?session|appointment)\b/i },
  { intent: "journey", pattern: /\b(journey|programme|program|plan for|\d+[-\s]?day|habit)\b/i },
  { intent: "sleep", pattern: /\b(sleep|insomnia|night|can'?t rest|neend)\b/i },
  { intent: "stress", pattern: /\b(stress|anxious|anxiety|overwhelm|tense|calm down|tanav)\b/i },
  { intent: "reflect", pattern: /\b(reflect|journal|feel(ing)?|grateful|gratitude|process (this|my))\b/i },
  { intent: "find_practice", pattern: /\b(practice|meditat|breath|pranayam|exercise|minutes?|ground(ing)?|relax)\b/i },
  { intent: "explain_technique", pattern: /\b(what is|what's|tell me about|explain|how does|origin|history of)\b/i },
];

export function classifyIntent(text: string): Intent {
  for (const r of RULES) if (r.pattern.test(text)) return r.intent;
  return "general";
}
