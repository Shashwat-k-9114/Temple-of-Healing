import { describe, expect, it } from "vitest";
import htmlDiscrepancy from "../generated/html-discrepancy-report.json";
import inconsistencyAudit from "../generated/inconsistency-audit.json";
import appendixReconciliation from "../generated/appendix-reconciliation.json";
import techniques from "../generated/techniques.json";

describe("HTML discrepancy report: UI options are never counted as techniques", () => {
  it("reports exactly 50 real TECHNIQUES records from index.html (not 51)", () => {
    expect(htmlDiscrepancy.htmlTechniqueRecordCount).toBe(50);
  });

  it("reports exactly 1 auxiliary picker option, tracked separately from the technique count", () => {
    expect(htmlDiscrepancy.auxiliaryPickerOptionCount).toBe(1);
    expect(htmlDiscrepancy.auxiliaryPickerOptions).toHaveLength(1);
    expect(htmlDiscrepancy.auxiliaryPickerOptions[0]).toMatchObject({ id: "other", name: "Something not listed here" });
  });

  it("the auxiliary option never appears in matched or html-only technique lists", () => {
    const inMatched = htmlDiscrepancy.matched.some((m) => m.htmlName === "Something not listed here");
    const inHtmlOnly = htmlDiscrepancy.htmlOnlyEntries.some((e) => e.name === "Something not listed here" || e.id === "other");
    expect(inMatched).toBe(false);
    expect(inHtmlOnly).toBe(false);
  });

  it("matched + html-only accounts for exactly the 50 real records", () => {
    expect(htmlDiscrepancy.matchedCount + htmlDiscrepancy.htmlOnlyCount).toBe(50);
  });

  it("matched + canonical-only accounts for exactly the 67 canonical techniques", () => {
    expect(htmlDiscrepancy.matchedCount + htmlDiscrepancy.canonicalOnlyCount).toBe(67);
  });

  it("holds the specific, recomputed figures (23 matched / 27 html-only / 44 canonical-only)", () => {
    expect(htmlDiscrepancy.matchedCount).toBe(23);
    expect(htmlDiscrepancy.htmlOnlyCount).toBe(27);
    expect(htmlDiscrepancy.canonicalOnlyCount).toBe(44);
  });
});

describe("Inconsistency audit: the ten inline-category-label mismatches", () => {
  it("audits exactly 10 inconsistencies", () => {
    expect(inconsistencyAudit.totalInconsistenciesAudited).toBe(10);
    expect(inconsistencyAudit.entries).toHaveLength(10);
  });

  it("every entry is structurally justified with no source wording altered", () => {
    for (const entry of inconsistencyAudit.entries) {
      expect(entry.wordingChanged).toBe(false);
      expect(entry.wordingMoved).toBe(false);
      expect(entry.wordingOmitted).toBe(false);
      expect(entry.wordingInferred).toBe(false);
      expect(entry.justification.length).toBeGreaterThan(0);
      expect(entry.rawSourceLine.length).toBeGreaterThan(0);
    }
  });

  it("does not silently claim confidence it can't establish — flags anything uncertain", () => {
    const lowConfidence = inconsistencyAudit.entries.filter((e) => e.confidence !== "high");
    expect(inconsistencyAudit.allEditorialReviewNeeded).toBe(lowConfidence.length > 0);
  });

  it("every audited entry corresponds to a real technique with a matching import note", () => {
    const notedSequences = new Set(techniques.filter((t) => t.importNotes.length > 0).map((t) => t.sourceSequence));
    for (const entry of inconsistencyAudit.entries) {
      expect(notedSequences.has(entry.sourceSequence)).toBe(true);
    }
    expect(inconsistencyAudit.entries).toHaveLength(notedSequences.size);
  });

  it("separately tracks the 2 best-guess appendix items without conflating them with the 10", () => {
    expect(inconsistencyAudit.relatedButDistinctNotes.items).toHaveLength(2);
  });
});

describe("Appendix reconciliation: all 75 source-list items accounted for transparently", () => {
  it("has exactly 75 entries", () => {
    expect(appendixReconciliation).toHaveLength(75);
  });

  it("covers source numbers 1 through 75 with no gaps or duplicates (accounting for combined ranges)", () => {
    const covered = new Set<number>();
    for (const entry of appendixReconciliation as { sourceNumber: string }[]) {
      const rangeMatch = /^(\d+)[–-](\d+)$/.exec(entry.sourceNumber);
      if (rangeMatch) {
        for (let n = Number(rangeMatch[1]); n <= Number(rangeMatch[2]); n++) covered.add(n);
      } else {
        covered.add(Number(entry.sourceNumber));
      }
    }
    const expected = new Set(Array.from({ length: 75 }, (_, i) => i + 1));
    expect(covered).toEqual(expected);
  });

  it("flags exactly 2 items as best-guess interpretations, matching the guide's own front matter", () => {
    const bestGuess = (appendixReconciliation as { isBestGuess: boolean }[]).filter((e) => e.isBestGuess);
    expect(bestGuess).toHaveLength(2);
  });
});
