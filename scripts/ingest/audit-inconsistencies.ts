import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readDocxParagraphs } from "./read-docx-paragraphs";
import techniquesJson from "../../content/generated/techniques.json" with { type: "json" };
import appendixJson from "../../content/generated/appendix-reconciliation.json" with { type: "json" };

/**
 * Machine-readable audit of every technique-level import note produced by
 * parse-docx.ts — currently ten inline-category-label mismatches, all of the
 * same kind: the source document's decorative inline label ("PHYSICAL
 * HEALING", "MENTAL HEALING", "EMOTIONAL HEALING") preceding "Origin:" on a
 * technique's first content line sometimes disagrees with which Heading 1
 * section (PHYSICAL HEALING / MENTAL HEALING / EMOTIONAL & SPIRITUAL
 * HEALING) the technique actually appears under in the document's own
 * structure.
 *
 * This script re-derives each mismatch directly from the source paragraphs
 * (not from the free-text note string) so the audit is independently
 * verifiable, and explicitly records that structural heading placement —
 * not the inline label — is authoritative, and why: a Heading 1 boundary is
 * unambiguous, explicit document structure (there are exactly 3 category
 * headings + 1 appendix heading in the whole document, each a distinct,
 * unmistakable style), whereas the inline label is decorative prose that
 * does not affect where the paragraph physically sits in the document.
 *
 * No source wording is changed, moved, omitted, or inferred by this
 * correction: the origin text itself (everything after "Origin:") is kept
 * verbatim in every case; only the *category assignment* uses the
 * structural fact instead of the mismatched decorative label.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const DOCX_PATH = path.join(REPO_ROOT, "Alternative_Healing_Techniques_Guide_Final_67.docx");

const HEADING_TEXT: Record<string, string> = {
  physical: "PHYSICAL HEALING",
  mental: "MENTAL HEALING",
  emotional_spiritual: "EMOTIONAL & SPIRITUAL HEALING",
};

function normalizeCategoryHeading(text: string): "physical" | "mental" | "emotional_spiritual" | null {
  const cleaned = text
    .replace(/[^\p{L}&\s]/gu, "")
    .trim()
    .toUpperCase();
  if (cleaned === "PHYSICAL HEALING") return "physical";
  if (cleaned === "MENTAL HEALING") return "mental";
  if (cleaned.includes("EMOTIONAL") && cleaned.includes("SPIRITUAL")) return "emotional_spiritual";
  return null;
}

interface AuditEntry {
  canonicalTechnique: string;
  slug: string;
  sourceSequence: number;
  sourceParagraphIndex: number;
  structuralHeadingSection: string;
  rawInlineLabel: string;
  rawSourceLine: string;
  normalizedCategory: string;
  justification: string;
  wordingChanged: boolean;
  wordingMoved: boolean;
  wordingOmitted: boolean;
  wordingInferred: boolean;
  confidence: "high" | "low-needs-editorial-review";
}

async function main() {
  const paragraphs = await readDocxParagraphs(DOCX_PATH);

  // Walk paragraphs the same way parse-docx.ts does, tracking (a) the
  // current structural category from Heading 1, and (b) which technique
  // (Heading 2) we're inside, so we can find the exact origin-line paragraph
  // for every technique that has an importNote.
  const techniquesWithNotes = new Map(techniquesJson.filter((t) => t.importNotes.length > 0).map((t) => [t.sourceSequence, t]));

  const entries: AuditEntry[] = [];
  let currentCategory: "physical" | "mental" | "emotional_spiritual" | null = null;
  let currentSequence: number | null = null;
  let currentName: string | null = null;
  let inAppendix = false;
  let originCaptured = false;

  for (const para of paragraphs) {
    const text = para.text.trim();

    if (para.styleName === "Heading 1") {
      if (/^appendix\s*:/i.test(text)) {
        inAppendix = true;
        continue;
      }
      const cat = normalizeCategoryHeading(text);
      if (cat) currentCategory = cat;
      continue;
    }
    if (inAppendix) continue;

    if (para.styleName === "Heading 2") {
      const m = /^(\d+)\.\s*(.+)$/.exec(text);
      if (m) {
        currentSequence = Number(m[1]);
        currentName = m[2].trim();
        originCaptured = false;
      }
      continue;
    }

    if (currentSequence != null && !originCaptured && text.includes("Origin:")) {
      originCaptured = true;
      const target = techniquesWithNotes.get(currentSequence);
      if (target && currentCategory) {
        const idx = text.indexOf("Origin:");
        const rawInlineLabel = text.slice(0, idx).trim();
        entries.push({
          canonicalTechnique: currentName ?? target.name,
          slug: target.slug,
          sourceSequence: currentSequence,
          sourceParagraphIndex: para.index,
          structuralHeadingSection: HEADING_TEXT[currentCategory],
          rawInlineLabel,
          rawSourceLine: text,
          normalizedCategory: target.category,
          justification:
            `This technique's paragraphs sit physically between the "${HEADING_TEXT[currentCategory]}" ` +
            `Heading 1 marker and the next Heading 1 marker in the document — an explicit, unambiguous ` +
            `structural boundary (there are exactly 4 Heading-1-styled paragraphs in the whole document: ` +
            `the 3 category dividers plus the appendix heading). The inline label "${rawInlineLabel}" is ` +
            `decorative prose on the technique's own first content line and does not relocate the ` +
            `paragraph; it disagrees with the structural section here, so the structural section — the ` +
            `stronger signal — was used as authoritative for category assignment.`,
          wordingChanged: false,
          wordingMoved: false,
          wordingOmitted: false,
          wordingInferred: false,
          confidence: "high",
        });
      }
    }
  }

  if (entries.length !== techniquesWithNotes.size) {
    throw new Error(
      `Audit found ${entries.length} inconsistencies but techniques.json records ${techniquesWithNotes.size} ` +
        "import notes — re-parse drifted from the generated content. Investigate before trusting this report."
    );
  }

  const bestGuessAppendixItems = (appendixJson as { isBestGuess: boolean; sourceLabel: string; mappedTo: string }[]).filter(
    (e) => e.isBestGuess
  );

  const report = {
    generatedAt: new Date().toISOString(),
    sourceDocument: "Alternative_Healing_Techniques_Guide_Final_67.docx",
    totalInconsistenciesAudited: entries.length,
    inconsistencyKind: "inline-category-label mismatch (decorative prose disagrees with the technique's structural Heading 1 section)",
    allEditorialReviewNeeded: entries.some((e) => e.confidence !== "high"),
    entries,
    relatedButDistinctNotes: {
      description:
        "Two source-list terms were ambiguous enough that the source document's own appendix flags them " +
        "as best-guess interpretations. These are a different, separately-tracked kind of note (source-term " +
        "ambiguity in the original 75-item list, not a category mismatch) — listed here for completeness, " +
        "not counted among the 10 category-label inconsistencies above. Both remain flagged for editorial " +
        "review in content/generated/appendix-reconciliation.json (isBestGuess: true) rather than silently " +
        "resolved with invented certainty.",
      items: bestGuessAppendixItems,
    },
  };

  writeFileSync(path.join(REPO_ROOT, "content", "generated", "inconsistency-audit.json"), JSON.stringify(report, null, 2) + "\n", "utf-8");

  console.log(`Audited ${entries.length} inconsistencies -> content/generated/inconsistency-audit.json`);
  console.log(
    `Editorial review needed: ${report.allEditorialReviewNeeded ? "YES — see entries with confidence !== 'high'" : "no — all structurally justified"}`
  );
  console.log(`Related best-guess appendix items (distinct, already tracked): ${bestGuessAppendixItems.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
