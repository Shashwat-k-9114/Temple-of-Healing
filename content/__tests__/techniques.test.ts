import { describe, expect, it } from "vitest";
import techniques from "../generated/techniques.json";
import { CATEGORY_EXPECTED_COUNTS, TechniqueListSchema } from "../schema/technique";

describe("canonical technique content", () => {
  it("passes schema validation", () => {
    const result = TechniqueListSchema.safeParse(techniques);
    expect(result.success).toBe(true);
  });

  it("contains exactly 67 techniques", () => {
    expect(techniques).toHaveLength(67);
  });

  it("matches the expected 22/10/35 category split", () => {
    const counts = { physical: 0, mental: 0, emotional_spiritual: 0 };
    for (const t of techniques) counts[t.category as keyof typeof counts]++;
    expect(counts).toEqual(CATEGORY_EXPECTED_COUNTS);
  });

  it("has unique slugs and names", () => {
    const slugs = new Set(techniques.map((t) => t.slug));
    const names = new Set(techniques.map((t) => t.name));
    expect(slugs.size).toBe(techniques.length);
    expect(names.size).toBe(techniques.length);
  });

  it("has non-empty required narrative and list sections for every technique", () => {
    for (const t of techniques) {
      expect(t.overview.length, `${t.name} overview`).toBeGreaterThan(0);
      expect(t.howItWorks.length, `${t.name} howItWorks`).toBeGreaterThan(0);
      expect(t.whatToExpect.length, `${t.name} whatToExpect`).toBeGreaterThan(0);
      expect(t.symptoms.length, `${t.name} symptoms`).toBeGreaterThan(0);
      expect(t.causes.length, `${t.name} causes`).toBeGreaterThan(0);
      expect(t.methodSteps.length, `${t.name} methodSteps`).toBeGreaterThan(0);
      expect(t.effects.length, `${t.name} effects`).toBeGreaterThan(0);
      expect(t.precautions.length, `${t.name} precautions`).toBeGreaterThan(0);
      expect(t.faqs.length, `${t.name} faqs`).toBeGreaterThan(0);
    }
  });

  it("has sequential source sequence numbers 1..67 with no gaps or repeats", () => {
    const sequences = techniques.map((t) => t.sourceSequence).sort((a, b) => a - b);
    expect(sequences).toEqual(Array.from({ length: 67 }, (_, i) => i + 1));
  });
});
