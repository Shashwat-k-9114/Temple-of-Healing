import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { extractHtmlTechniques, findAuxiliaryPickerOptions } from "../extract-html-techniques";
import techniques from "../../../content/generated/techniques.json";

const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");
const realHtml = readFileSync(path.join(REPO_ROOT, "index.html"), "utf-8");

describe("extractHtmlTechniques against the real prototype", () => {
  it("finds exactly 50 real technique records in the TECHNIQUES array", () => {
    const result = extractHtmlTechniques(realHtml);
    expect(result).toHaveLength(50);
  });

  it("never includes the auxiliary 'Something not listed here' picker option as a technique", () => {
    const result = extractHtmlTechniques(realHtml);
    expect(result.find((t) => t.id === "other")).toBeUndefined();
    expect(result.find((t) => t.name === "Something not listed here")).toBeUndefined();
  });

  it("finds exactly one auxiliary picker option, separately, and it is the experience-log 'other' entry", () => {
    const aux = findAuxiliaryPickerOptions(realHtml);
    expect(aux).toHaveLength(1);
    expect(aux[0]).toMatchObject({ id: "other", name: "Something not listed here" });
  });

  it("every extracted record has a non-empty id and name", () => {
    const result = extractHtmlTechniques(realHtml);
    for (const t of result) {
      expect(t.id.length).toBeGreaterThan(0);
      expect(t.name.length).toBeGreaterThan(0);
    }
  });
});

describe("extractHtmlTechniques regression: UI options must never be misclassified as techniques", () => {
  it("ignores a picker option concatenated after the TECHNIQUES array in a synthetic document", () => {
    const synthetic = `
      <script>
        const TECHNIQUES = [
          { id: "alpha", name: "Alpha Technique", category: "Physical" },
          { id: "beta", name: "Beta Technique", category: "Mental" },
        ];
        function render() {
          const options = TECHNIQUES.map((t) => ({ id: t.id, name: t.name })).concat([
            { id: "other", name: "Something not listed here" },
          ]);
          return options;
        }
      </script>
    `;
    const result = extractHtmlTechniques(synthetic);
    expect(result).toHaveLength(2);
    expect(result.map((t) => t.id)).toEqual(["alpha", "beta"]);

    const aux = findAuxiliaryPickerOptions(synthetic);
    expect(aux).toHaveLength(1);
    expect(aux[0].id).toBe("other");
  });

  it("does not let an auxiliary option's own array literal be mistaken for TECHNIQUES", () => {
    const synthetic = `
      const TECHNIQUES = [{ id: "solo", name: "Solo Technique" }];
      const pickerOnly = [{ id: "other", name: "Something not listed here" }];
    `;
    const result = extractHtmlTechniques(synthetic);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("solo");
  });

  it("throws a clear error rather than silently returning zero if TECHNIQUES is missing", () => {
    expect(() => extractHtmlTechniques("<script>const OTHER_DATA = [];</script>")).toThrow(/TECHNIQUES/);
  });
});

describe("discrepancy arithmetic stays internally consistent", () => {
  it("matched + html-only equals the real TECHNIQUES record count (never the auxiliary-inflated count)", () => {
    const htmlEntries = extractHtmlTechniques(realHtml);
    const normalize = (name: string) =>
      name
        .toLowerCase()
        .replace(/\([^)]*\)/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
    const canonicalNames = new Set(techniques.map((t) => normalize(t.name)));
    const matchedCount = htmlEntries.filter((e) => canonicalNames.has(normalize(e.name))).length;
    const htmlOnlyCount = htmlEntries.length - matchedCount;

    expect(matchedCount + htmlOnlyCount).toBe(50);
    expect(htmlEntries).toHaveLength(50);
  });

  it("matched + canonical-only equals the canonical technique count (67)", () => {
    const htmlEntries = extractHtmlTechniques(realHtml);
    const normalize = (name: string) =>
      name
        .toLowerCase()
        .replace(/\([^)]*\)/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
    const htmlNames = new Set(htmlEntries.map((e) => normalize(e.name)));
    const canonicalOnlyCount = techniques.filter((t) => !htmlNames.has(normalize(t.name))).length;
    const matchedCount = techniques.length - canonicalOnlyCount;

    expect(matchedCount + canonicalOnlyCount).toBe(67);
  });
});
