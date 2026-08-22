/**
 * Deterministic, keyword-based tag derivation.
 *
 * Tags are never invented — each is only attached when one of its trigger keywords
 * literally appears in the technique's own source text (overview / symptoms / causes /
 * effects / what-to-expect / how-it-works). This keeps tagging transparent and traceable,
 * and gives the guided-intake goal picker and recommendation engine a shared vocabulary.
 *
 * This is the single source of truth, used both by the ingestion pipeline
 * (scripts/ingest/tags.ts re-exports it) and by the running app (technique
 * cards, filters, recommendation engine).
 */

export const TAG_RULES: Record<string, string[]> = {
  "stress-relief": ["stress", "relax", "calm", "tension"],
  anxiety: ["anxiety", "anxious", "worry", "nervous"],
  sleep: ["sleep", "insomnia", "rest"],
  "pain-relief": ["pain", "ache", "sore", "joint", "muscul"],
  digestion: ["digest", "bloat", "acidity", "appetite", "gut"],
  "energy-vitality": ["energy", "fatigue", "stamina", "vitality", "tired"],
  "emotional-release": ["emotion", "grief", "sadness", "release", "cathar"],
  clarity: ["clarity", "focus", "concentration", "mental fog", "brain fog"],
  "chronic-support": ["chronic"],
  respiratory: ["respirat", "breath", "asthma", "lung", "sinus"],
  "skin-health": ["skin", "eczema", "acne", "dermat"],
  "immune-support": ["immun", "infection"],
  "spiritual-growth": ["spiritual", "soul", "consciousness", "enlighten", "divine"],
  "self-discovery": ["self-awareness", "self-discovery", "insight into", "understand yourself", "inner"],
  relationships: ["relationship", "connection with others", "communication"],
  "trauma-support": ["trauma", "past life", "regression"],
  detox: ["detox", "toxin", "cleanse", "cleansing"],
  "posture-movement": ["posture", "alignment", "movement", "mobility"],
  "weight-management": ["weight loss", "weight management", "metabolism"],
  "sensory-touch": ["massage", "touch", "hands-on", "manual therapy"],
};

export const TAG_LABELS: Record<string, string> = {
  "stress-relief": "Stress relief",
  anxiety: "Anxiety",
  sleep: "Sleep",
  "pain-relief": "Pain relief",
  digestion: "Digestion",
  "energy-vitality": "Energy & vitality",
  "emotional-release": "Emotional release",
  clarity: "Mental clarity",
  "chronic-support": "Chronic condition support",
  respiratory: "Respiratory health",
  "skin-health": "Skin health",
  "immune-support": "Immune support",
  "spiritual-growth": "Spiritual growth",
  "self-discovery": "Self-discovery",
  relationships: "Relationships",
  "trauma-support": "Trauma support",
  detox: "Detox",
  "posture-movement": "Posture & movement",
  "weight-management": "Weight management",
  "sensory-touch": "Hands-on / touch based",
};

export function deriveTags(haystackParts: string[]): string[] {
  const haystack = haystackParts.join(" \n ").toLowerCase();
  const tags: string[] = [];
  for (const [tag, keywords] of Object.entries(TAG_RULES)) {
    if (keywords.some((k) => haystack.includes(k))) {
      tags.push(tag);
    }
  }
  return tags;
}
