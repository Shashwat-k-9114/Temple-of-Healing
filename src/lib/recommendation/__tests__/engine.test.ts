import { describe, expect, it } from "vitest";
import { rankTechniques, scoreTechnique, ENGINE_VERSION } from "../engine";
import type { RecommendationTechniqueInput } from "../engine";
import type { IntakeAnswers } from "@/lib/intake/schema";

function makeTechnique(overrides: Partial<RecommendationTechniqueInput>): RecommendationTechniqueInput {
  return {
    id: "id-1",
    slug: "slug-1",
    name: "Technique One",
    category: "physical",
    tags: [],
    precautions: ["Generally safe for most people."],
    durationFrequency: "30–45 minutes per session.",
    overview: "A calm, relaxing practice.",
    howItWorks: "Gentle technique.",
    methodSteps: ["Step one", "Step two"],
    whatToExpect: "A relaxing, gentle experience.",
    ...overrides,
  };
}

function makePreferences(overrides: Partial<IntakeAnswers>): IntakeAnswers {
  return {
    goals: ["stress-relief"],
    cautionFlags: [],
    preferredCategories: [],
    ...overrides,
  };
}

describe("recommendation engine", () => {
  it("is deterministic for identical input", () => {
    const prefs = makePreferences({ goals: ["stress-relief", "sleep"] });
    const techniques = [
      makeTechnique({ id: "a", slug: "a", name: "A", tags: ["stress-relief"] }),
      makeTechnique({ id: "b", slug: "b", name: "B", tags: ["sleep", "stress-relief"] }),
    ];
    const run1 = rankTechniques(prefs, techniques);
    const run2 = rankTechniques(prefs, techniques);
    expect(run1).toEqual(run2);
  });

  it("ranks techniques with more matching goal tags higher", () => {
    const prefs = makePreferences({ goals: ["stress-relief", "sleep", "anxiety"] });
    const techniques = [
      makeTechnique({ id: "low", slug: "low", name: "Low Match", tags: ["digestion"] }),
      makeTechnique({ id: "high", slug: "high", name: "High Match", tags: ["stress-relief", "sleep", "anxiety"] }),
    ];
    const results = rankTechniques(prefs, techniques);
    expect(results[0].slug).toBe("high");
    expect(results[0].score).toBeGreaterThan(results[1].score);
  });

  it("breaks ties deterministically by name when scores are equal", () => {
    const prefs = makePreferences({ goals: ["stress-relief"] });
    const techniques = [
      makeTechnique({ id: "z", slug: "z", name: "Zebra Technique", tags: ["stress-relief"] }),
      makeTechnique({ id: "a", slug: "a", name: "Aardvark Technique", tags: ["stress-relief"] }),
    ];
    const results = rankTechniques(prefs, techniques);
    expect(results[0].name).toBe("Aardvark Technique");
    expect(results[1].name).toBe("Zebra Technique");
  });

  it("handles insufficient data (no optional preferences) without throwing and returns neutral-ish scores", () => {
    const prefs = makePreferences({ goals: ["stress-relief"] });
    const technique = makeTechnique({ tags: ["stress-relief"] });
    const result = scoreTechnique(prefs, technique);
    expect(result.score).toBeGreaterThan(0);
    expect(Number.isFinite(result.score)).toBe(true);
  });

  it("flags but does not silently hide a caution match by default", () => {
    const prefs = makePreferences({ goals: ["pain-relief"], cautionFlags: ["pregnancy"] });
    const technique = makeTechnique({
      tags: ["pain-relief"],
      precautions: ["Not recommended during pregnancy without practitioner guidance."],
    });
    const result = scoreTechnique(prefs, technique);
    expect(result.cautionMatches).toHaveLength(1);
    expect(result.cautionMatches[0].flag).toBe("pregnancy");

    const baseline = scoreTechnique({ ...prefs, cautionFlags: [] }, technique);
    expect(result.score).toBeLessThan(baseline.score);
  });

  it("hard-excludes caution matches only when explicitly requested", () => {
    const prefs = makePreferences({ goals: ["pain-relief"], cautionFlags: ["pregnancy"] });
    const techniques = [
      makeTechnique({ id: "flagged", slug: "flagged", tags: ["pain-relief"], precautions: ["Avoid during pregnancy."] }),
      makeTechnique({ id: "clear", slug: "clear", name: "Clear One", tags: ["pain-relief"] }),
    ];
    const softResults = rankTechniques(prefs, techniques);
    expect(softResults).toHaveLength(2);

    const hardResults = rankTechniques(prefs, techniques, { excludeCautionMatches: true });
    expect(hardResults).toHaveLength(1);
    expect(hardResults[0].slug).toBe("clear");
  });

  it("respects a result limit", () => {
    const prefs = makePreferences({ goals: ["stress-relief"] });
    const techniques = Array.from({ length: 10 }, (_, i) =>
      makeTechnique({ id: `t${i}`, slug: `t${i}`, name: `T${i}`, tags: ["stress-relief"] })
    );
    const results = rankTechniques(prefs, techniques, { limit: 3 });
    expect(results).toHaveLength(3);
    expect(results.map((r) => r.rank)).toEqual([1, 2, 3]);
  });

  it("exposes a stable engine version string", () => {
    expect(ENGINE_VERSION).toBe("rules-v1");
  });
});
