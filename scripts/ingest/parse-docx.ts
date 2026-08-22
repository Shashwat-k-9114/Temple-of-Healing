import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readDocxParagraphs, type DocxParagraph } from "./read-docx-paragraphs";
import { deriveTags } from "./tags";
import { uniqueSlugs } from "./slugify";
import {
  CATEGORY_EXPECTED_COUNTS,
  TechniqueListSchema,
  type HealingCategory,
  type Technique,
  type TechniqueFaq,
} from "../../content/schema/technique";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const SOURCE_DOCX = path.join(REPO_ROOT, "Alternative_Healing_Techniques_Guide_Final_67.docx");
const OUT_DIR = path.join(REPO_ROOT, "content", "generated");
const SOURCE_VERSION = "Alternative_Healing_Techniques_Guide_Final_67.docx (2026-08-22)";

const SECTION_HEADERS = [
  "Overview",
  "Symptoms & Conditions Addressed",
  "Underlying Causes / Philosophy",
  "How It Works",
  "Step-by-Step Method / Session Process",
  "Effects & Benefits",
  "What to Expect (Session Experience)",
  "Precautions & Who Should Be Cautious",
  "Frequently Asked Questions",
] as const;
type SectionHeader = (typeof SECTION_HEADERS)[number];

const SECTION_FIELD: Record<SectionHeader, keyof RawSections> = {
  Overview: "overview",
  "Symptoms & Conditions Addressed": "symptoms",
  "Underlying Causes / Philosophy": "causes",
  "How It Works": "howItWorks",
  "Step-by-Step Method / Session Process": "methodSteps",
  "Effects & Benefits": "effects",
  "What to Expect (Session Experience)": "whatToExpect",
  "Precautions & Who Should Be Cautious": "precautions",
  "Frequently Asked Questions": "faqs",
};

const DURATION_PREFIX = "Typical Duration / Frequency:";

interface RawSections {
  overview: string[];
  symptoms: string[];
  causes: string[];
  howItWorks: string[];
  methodSteps: string[];
  effects: string[];
  whatToExpect: string[];
  precautions: string[];
  faqs: TechniqueFaq[];
}

function emptyRawSections(): RawSections {
  return {
    overview: [],
    symptoms: [],
    causes: [],
    howItWorks: [],
    methodSteps: [],
    effects: [],
    whatToExpect: [],
    precautions: [],
    faqs: [],
  };
}

interface RawTechnique {
  sourceSequence: number;
  name: string;
  category: HealingCategory;
  inlineCategoryLabel: string;
  origin: string;
  durationFrequency: string;
  disclaimerSeen: string | null;
  startIndex: number;
  endIndex: number;
  sections: RawSections;
}

function normalizeCategoryHeading(text: string): HealingCategory | null {
  const cleaned = text
    .replace(/[^\p{L}&\s]/gu, "")
    .trim()
    .toUpperCase();
  if (cleaned === "PHYSICAL HEALING") return "physical";
  if (cleaned === "MENTAL HEALING") return "mental";
  if (cleaned.includes("EMOTIONAL") && cleaned.includes("SPIRITUAL")) return "emotional_spiritual";
  return null;
}

function isAppendixHeading(text: string): boolean {
  return /^appendix\s*:/i.test(text.trim());
}

interface ParseResult {
  techniques: RawTechnique[];
  disclaimerVariants: Map<string, number>;
  centralDisclaimer: string;
  appendixParagraphs: DocxParagraph[];
  importNotesByTechnique: Map<number, string[]>;
}

function parseParagraphs(paragraphs: DocxParagraph[]): ParseResult {
  const techniques: RawTechnique[] = [];
  const disclaimerVariants = new Map<string, number>();
  const importNotesByTechnique = new Map<number, string[]>();
  const appendixParagraphs: DocxParagraph[] = [];

  let currentCategory: HealingCategory | null = null;
  let current: RawTechnique | null = null;
  let currentSection: SectionHeader | null = null;
  let pendingFaqQuestion: string | null = null;
  let inAppendix = false;

  const finishTechnique = (endIndex: number) => {
    if (current) {
      current.endIndex = endIndex;
      techniques.push(current);
    }
    current = null;
    currentSection = null;
    pendingFaqQuestion = null;
  };

  for (const para of paragraphs) {
    const text = para.text.trim();

    if (para.styleName === "Heading 1") {
      if (isAppendixHeading(text)) {
        finishTechnique(para.index - 1);
        inAppendix = true;
        continue;
      }
      const cat = normalizeCategoryHeading(text);
      if (cat) {
        finishTechnique(para.index - 1);
        currentCategory = cat;
      }
      continue;
    }

    if (inAppendix) {
      appendixParagraphs.push(para);
      continue;
    }

    if (para.styleName === "Heading 2") {
      finishTechnique(para.index - 1);
      const m = /^(\d+)\.\s*(.+)$/.exec(text);
      if (!m) {
        throw new Error(`Heading 2 paragraph ${para.index} does not match "N. Name" pattern: ${JSON.stringify(text)}`);
      }
      current = {
        sourceSequence: Number(m[1]),
        name: m[2].trim(),
        category: currentCategory ?? "physical",
        inlineCategoryLabel: "",
        origin: "",
        durationFrequency: "",
        disclaimerSeen: null,
        startIndex: para.index,
        endIndex: para.index,
        sections: emptyRawSections(),
      };
      continue;
    }

    if (!current) continue; // front matter / table of contents before technique 1

    if (!current.origin && text.includes("Origin:")) {
      const idx = text.indexOf("Origin:");
      current.inlineCategoryLabel = text.slice(0, idx).trim();
      current.origin = text.slice(idx + "Origin:".length).trim();
      continue;
    }

    if (para.boldText.startsWith(DURATION_PREFIX)) {
      current.durationFrequency = text.slice(text.indexOf(DURATION_PREFIX) + DURATION_PREFIX.length).trim();
      currentSection = null;
      continue;
    }

    if (text.startsWith("Note:")) {
      current.disclaimerSeen = text;
      disclaimerVariants.set(text, (disclaimerVariants.get(text) ?? 0) + 1);
      continue;
    }

    const matchedHeader = (SECTION_HEADERS as readonly string[]).find((h) => para.boldText.trim() === h && text === h) as
      SectionHeader | undefined;
    if (matchedHeader) {
      currentSection = matchedHeader;
      pendingFaqQuestion = null;
      continue;
    }

    if (!text) continue;

    if (currentSection === "Frequently Asked Questions") {
      if (para.boldText.startsWith("Q:") || text.startsWith("Q:")) {
        pendingFaqQuestion = text;
      } else if (pendingFaqQuestion) {
        const question = pendingFaqQuestion.replace(/^Q:\s*/, "").trim();
        const answer = text.replace(/^A:\s*/, "").trim();
        current.sections.faqs.push({ question, answer });
        pendingFaqQuestion = null;
      } else {
        const notes = importNotesByTechnique.get(current.sourceSequence) ?? [];
        notes.push(`Unattached FAQ text near paragraph ${para.index}: ${text.slice(0, 80)}`);
        importNotesByTechnique.set(current.sourceSequence, notes);
      }
      continue;
    }

    if (currentSection) {
      const field = SECTION_FIELD[currentSection];
      if (field !== "faqs") {
        (current.sections[field] as string[]).push(text);
      }
    }
  }
  finishTechnique(paragraphs[paragraphs.length - 1]?.index ?? 0);

  return { techniques, disclaimerVariants, centralDisclaimer: "", appendixParagraphs, importNotesByTechnique };
}

function toCanonicalTechnique(raw: RawTechnique, slug: string, importNotes: string[]): Technique {
  const overview = raw.sections.overview.join("\n\n");
  const howItWorks = raw.sections.howItWorks.join("\n\n");
  const whatToExpect = raw.sections.whatToExpect.join("\n\n");

  const notes = [...importNotes];
  const expectedInlineLabel =
    raw.category === "physical" ? "PHYSICAL HEALING" : raw.category === "mental" ? "MENTAL HEALING" : "EMOTIONAL & SPIRITUAL HEALING";
  if (raw.inlineCategoryLabel && raw.inlineCategoryLabel !== expectedInlineLabel) {
    notes.push(
      `Inline label in source reads "${raw.inlineCategoryLabel}" but structural section places this technique under "${expectedInlineLabel}"; structural section was used as authoritative.`
    );
  }

  const tags = deriveTags([
    overview,
    howItWorks,
    whatToExpect,
    raw.sections.symptoms.join(" "),
    raw.sections.causes.join(" "),
    raw.sections.effects.join(" "),
  ]);

  return {
    slug,
    sourceSequence: raw.sourceSequence,
    name: raw.name,
    category: raw.category,
    origin: raw.origin,
    overview,
    symptoms: raw.sections.symptoms,
    causes: raw.sections.causes,
    howItWorks,
    methodSteps: raw.sections.methodSteps,
    effects: raw.sections.effects,
    whatToExpect,
    durationFrequency: raw.durationFrequency,
    precautions: raw.sections.precautions,
    faqs: raw.sections.faqs,
    tags,
    evidenceStatus: "traditional_practitioner_reported",
    publishState: "published",
    sourceDocument: "Alternative_Healing_Techniques_Guide_Final_67.docx",
    sourceVersion: SOURCE_VERSION,
    sourceParagraphRange: [raw.startIndex, raw.endIndex],
    importNotes: notes,
  };
}

interface AppendixEntry {
  sourceNumber: string;
  sourceLabel: string;
  mappedTo: string;
  isDuplicateOf: string | null;
  isBestGuess: boolean;
}

function parseAppendix(paragraphs: DocxParagraph[]): AppendixEntry[] {
  const entries: AppendixEntry[] = [];
  const lineRe = /^#(\d+(?:–\d+)?)\s+"([^"]+)"\s*→\s*(.+)$/;
  for (const para of paragraphs) {
    const text = para.text.trim();
    const m = lineRe.exec(text);
    if (!m) continue;
    const [, sourceNumber, sourceLabel, rest] = m;
    const dupMatch = /^=\s*#(\d+)\s*→\s*(.+)$/.exec(rest);
    entries.push({
      sourceNumber,
      sourceLabel,
      mappedTo: dupMatch ? dupMatch[2] : rest,
      isDuplicateOf: dupMatch ? dupMatch[1] : null,
      isBestGuess: /best-guess/i.test(rest),
    });
  }
  return entries;
}

async function main() {
  const paragraphs = await readDocxParagraphs(SOURCE_DOCX);
  const { techniques: rawTechniques, disclaimerVariants, appendixParagraphs, importNotesByTechnique } = parseParagraphs(paragraphs);

  const slugs = uniqueSlugs(rawTechniques.map((t) => ({ sourceSequence: t.sourceSequence, name: t.name })));
  const techniques = rawTechniques
    .sort((a, b) => a.sourceSequence - b.sourceSequence)
    .map((raw) => toCanonicalTechnique(raw, slugs.get(raw.sourceSequence)!, importNotesByTechnique.get(raw.sourceSequence) ?? []));

  const appendix = parseAppendix(appendixParagraphs);

  const errors: string[] = [];
  const warnings: string[] = [];

  if (techniques.length !== 67) {
    errors.push(`Expected exactly 67 techniques, found ${techniques.length}.`);
  }
  const categoryCounts: Record<HealingCategory, number> = { physical: 0, mental: 0, emotional_spiritual: 0 };
  for (const t of techniques) categoryCounts[t.category]++;
  for (const [cat, expected] of Object.entries(CATEGORY_EXPECTED_COUNTS) as [HealingCategory, number][]) {
    if (categoryCounts[cat] !== expected) {
      errors.push(`Category "${cat}" expected ${expected} techniques, found ${categoryCounts[cat]}.`);
    }
  }

  const slugCounts = new Map<string, number>();
  const nameCounts = new Map<string, number>();
  for (const t of techniques) {
    slugCounts.set(t.slug, (slugCounts.get(t.slug) ?? 0) + 1);
    nameCounts.set(t.name, (nameCounts.get(t.name) ?? 0) + 1);
  }
  for (const [slug, count] of slugCounts) if (count > 1) errors.push(`Duplicate slug "${slug}" (${count} occurrences).`);
  for (const [name, count] of nameCounts) if (count > 1) errors.push(`Duplicate technique name "${name}" (${count} occurrences).`);

  const zodResult = TechniqueListSchema.safeParse(techniques);
  if (!zodResult.success) {
    for (const issue of zodResult.error.issues) {
      errors.push(`Schema validation: ${issue.path.join(".")}: ${issue.message}`);
    }
  }

  if (disclaimerVariants.size > 1) {
    warnings.push(
      `Found ${disclaimerVariants.size} distinct disclaimer sentence variants across techniques (expected 1 uniform sentence). Using the most common as the central disclaimer.`
    );
  }
  const centralDisclaimer = [...disclaimerVariants.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const missingDisclaimer = 67 - [...disclaimerVariants.values()].reduce((a, b) => a + b, 0);
  if (missingDisclaimer > 0) warnings.push(`${missingDisclaimer} technique(s) had no trailing "Note:" disclaimer paragraph detected.`);

  const notesCount = techniques.reduce((acc, t) => acc + t.importNotes.length, 0);
  if (notesCount > 0) warnings.push(`${notesCount} technique-level import note(s) recorded (see importNotes on each record).`);

  if (errors.length > 0) {
    console.error("Content ingestion FAILED validation:");
    for (const e of errors) console.error(`  - ${e}`);
    process.exitCode = 1;
  }

  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(path.join(OUT_DIR, "techniques.json"), JSON.stringify(techniques, null, 2) + "\n", "utf-8");
  writeFileSync(path.join(OUT_DIR, "appendix-reconciliation.json"), JSON.stringify(appendix, null, 2) + "\n", "utf-8");
  writeFileSync(
    path.join(OUT_DIR, "disclaimer.json"),
    JSON.stringify({ centralDisclaimer, variantsSeen: [...disclaimerVariants.keys()] }, null, 2) + "\n",
    "utf-8"
  );

  const report = {
    generatedAt: new Date().toISOString(),
    sourceDocument: "Alternative_Healing_Techniques_Guide_Final_67.docx",
    sourceVersion: SOURCE_VERSION,
    totalTechniques: techniques.length,
    categoryCounts,
    expectedCategoryCounts: CATEGORY_EXPECTED_COUNTS,
    appendixEntriesParsed: appendix.length,
    errors,
    warnings,
    status: errors.length === 0 ? "PASSED" : "FAILED",
  };
  writeFileSync(path.join(OUT_DIR, "import-report.json"), JSON.stringify(report, null, 2) + "\n", "utf-8");

  console.log(
    `Ingested ${techniques.length} techniques (physical=${categoryCounts.physical}, mental=${categoryCounts.mental}, emotional_spiritual=${categoryCounts.emotional_spiritual}).`
  );
  console.log(`Appendix reconciliation entries: ${appendix.length}`);
  console.log(`Warnings: ${warnings.length}, Errors: ${errors.length}`);
  console.log(`Status: ${report.status}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
