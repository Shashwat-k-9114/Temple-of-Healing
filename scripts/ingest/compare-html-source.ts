import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import techniques from "../../content/generated/techniques.json" with { type: "json" };

/**
 * The prototype index.html embeds its own ad-hoc technique array (~50 entries),
 * distinct from and only partially overlapping with the 67 canonical techniques in
 * the Word guide. This script produces a factual discrepancy report so the mismatch
 * is documented rather than silently papered over, per the build brief.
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
  const re = /id:'([^']*)',\s*name:'((?:[^'\\]|\\.)*)'/g;
  const htmlEntries: { id: string; name: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    htmlEntries.push({ id: m[1], name: m[2].replace(/\\'/g, "'") });
  }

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

  const report = {
    generatedAt: new Date().toISOString(),
    summary: `index.html contains ${htmlEntries.length} technique entries; the canonical Word guide defines 67. ${matched.length} names match directly, ${htmlOnly.length} exist only in index.html (not part of the 67 canonical techniques and were NOT imported), and ${canonicalOnly.length} canonical techniques have no counterpart in index.html at all.`,
    htmlEntryCount: htmlEntries.length,
    canonicalEntryCount: techniques.length,
    matchedCount: matched.length,
    htmlOnlyCount: htmlOnly.length,
    canonicalOnlyCount: canonicalOnly.length,
    htmlOnlyEntries: htmlOnly,
    canonicalOnlyEntries: canonicalOnly,
    matched,
  };

  writeFileSync(
    path.join(REPO_ROOT, "content", "generated", "html-discrepancy-report.json"),
    JSON.stringify(report, null, 2) + "\n",
    "utf-8"
  );
  console.log(report.summary);
}

main();
