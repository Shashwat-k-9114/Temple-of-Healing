import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import techniques from "../../content/generated/techniques.json" with { type: "json" };
import { extractHtmlTechniques, findAuxiliaryPickerOptions } from "./extract-html-techniques";

/**
 * The prototype index.html embeds its own `TECHNIQUES` data array — 50 real
 * records, distinct from and only partially overlapping with the 67
 * canonical techniques in the Word guide. A separate, UI-only "Something not
 * listed here" picker option is concatenated onto a *different* `options`
 * array at render time for the experience-log picker — it is never part of
 * `TECHNIQUES` and must never be counted as a technique. Both are extracted
 * and reported explicitly and separately below so that can never happen
 * silently again (see extract-html-techniques.ts + its regression test).
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");

function normalize(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function main() {
  const html = readFileSync(path.join(REPO_ROOT, "index.html"), "utf-8");
  const htmlEntries = extractHtmlTechniques(html).map((e) => ({ id: e.id, name: e.name }));
  const auxiliaryOptions = findAuxiliaryPickerOptions(html);

  const canonicalByNorm = new Map(techniques.map((t) => [normalize(t.name), t]));
  const htmlByNorm = new Map(htmlEntries.map((e) => [normalize(e.name), e]));

  const matched: { htmlName: string; canonicalName: string; slug: string }[] = [];
  const htmlOnly: { id: string; name: string }[] = [];
  for (const e of htmlEntries) {
    const norm = normalize(e.name);
    const canonical = canonicalByNorm.get(norm);
    if (canonical) {
      matched.push({ htmlName: e.name, canonicalName: canonical.name, slug: canonical.slug });
    } else {
      htmlOnly.push(e);
    }
  }

  const canonicalOnly = techniques
    .filter((t) => !htmlByNorm.has(normalize(t.name)))
    .map((t) => ({ slug: t.slug, name: t.name, sourceSequence: t.sourceSequence }));

  // Sanity guard: the auxiliary picker option must never leak into the
  // technique comparison sets, however this script is refactored later.
  for (const aux of auxiliaryOptions) {
    if (htmlEntries.some((e) => e.id === aux.id && e.name === aux.name)) {
      throw new Error(
        `Auxiliary picker option "${aux.name}" (id: ${aux.id}) was found inside the extracted TECHNIQUES array — ` +
          "this must never happen. Check extractHtmlTechniques() and findAuxiliaryPickerOptions()."
      );
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    methodology:
      "htmlTechniqueRecordCount is the length of the literal `const TECHNIQUES = [...]` array in index.html, " +
      "evaluated as real JS values (not a text regex). auxiliaryPickerOptionCount counts UI-only options " +
      "concatenated onto a *separate* options array at render time (e.g. an experience-log picker's " +
      "'Something not listed here' entry) — these are never technique records and are always excluded " +
      "from every comparison below.",
    summary:
      `index.html's TECHNIQUES array contains ${htmlEntries.length} real technique records ` +
      `(plus ${auxiliaryOptions.length} auxiliary UI picker option${auxiliaryOptions.length === 1 ? "" : "s"}, excluded from all comparisons below); ` +
      `the canonical Word guide defines ${techniques.length} techniques. ${matched.length} names match directly, ` +
      `${htmlOnly.length} exist only in index.html (not part of the ${techniques.length} canonical techniques and were NOT imported), ` +
      `and ${canonicalOnly.length} canonical techniques have no counterpart in index.html at all.`,
    htmlTechniqueRecordCount: htmlEntries.length,
    auxiliaryPickerOptionCount: auxiliaryOptions.length,
    auxiliaryPickerOptions: auxiliaryOptions,
    canonicalEntryCount: techniques.length,
    matchedCount: matched.length,
    htmlOnlyCount: htmlOnly.length,
    canonicalOnlyCount: canonicalOnly.length,
    htmlOnlyEntries: htmlOnly,
    canonicalOnlyEntries: canonicalOnly,
    matched,

    // Deprecated aliases kept for any external tooling reading the old shape;
    // always equal to htmlTechniqueRecordCount now that it's computed correctly.
    htmlEntryCount: htmlEntries.length,
  };

  writeFileSync(
    path.join(REPO_ROOT, "content", "generated", "html-discrepancy-report.json"),
    JSON.stringify(report, null, 2) + "\n",
    "utf-8"
  );
  console.log(report.summary);
}

main();
