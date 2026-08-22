import { describe, expect, it } from "vitest";
import { filterTechniques, parseLibrarySearchParams } from "../library-filters";
import type { TechniqueSummary } from "../techniques";

function make(overrides: Partial<TechniqueSummary>): TechniqueSummary {
  return {
    id: "1",
    slug: "reiki",
    name: "Reiki",
    category: "emotional_spiritual",
    origin: "Japan",
    overview: "Gentle energy healing.",
    durationFrequency: "45-60 minutes",
    tags: ["stress-relief"],
    touchLevel: "hands-on",
    ...overrides,
  };
}

describe("library filters", () => {
  it("filters by category", () => {
    const items = [make({ category: "physical", name: "A" }), make({ category: "mental", name: "B" })];
    expect(filterTechniques(items, { category: "physical" })).toHaveLength(1);
  });

  it("filters by touch level", () => {
    const items = [make({ touchLevel: "hands-on", name: "A" }), make({ touchLevel: "no-touch", name: "B" })];
    expect(filterTechniques(items, { touch: "no-touch" })[0].name).toBe("B");
  });

  it("filters by goal tag", () => {
    const items = [make({ tags: ["sleep"], name: "A" }), make({ tags: ["stress-relief"], name: "B" })];
    expect(filterTechniques(items, { goal: "sleep" })[0].name).toBe("A");
  });

  it("full-text searches name, overview, and origin", () => {
    const items = [make({ name: "Ayurveda", overview: "doshas" }), make({ name: "Reiki", overview: "energy" })];
    expect(filterTechniques(items, { q: "dosha" })[0].name).toBe("Ayurveda");
  });

  it("returns an empty array rather than throwing when nothing matches", () => {
    const items = [make({})];
    expect(filterTechniques(items, { q: "nonexistent-term-xyz" })).toEqual([]);
  });

  it("sorts by name by default", () => {
    const items = [make({ name: "Zebra" }), make({ name: "Aardvark" })];
    const result = filterTechniques(items, {});
    expect(result.map((t) => t.name)).toEqual(["Aardvark", "Zebra"]);
  });

  it("parses search params, taking the first value of array params", () => {
    const parsed = parseLibrarySearchParams({ q: ["hello", "world"], category: "physical" });
    expect(parsed.q).toBe("hello");
    expect(parsed.category).toBe("physical");
  });
});
