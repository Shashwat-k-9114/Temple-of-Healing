import { execSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Content-generation drift check for CI: re-runs the full ingestion pipeline
 * (docx parse -> HTML discrepancy compare -> inconsistency audit) and proves
 * the regenerated files are identical in substance to what's committed.
 *
 * The only field allowed to differ is `generatedAt` (an ISO timestamp of
 * when the script ran) — everything else must match exactly, which is what
 * makes the pipeline "deterministic" in the sense that matters: the same
 * source .docx and .html always produce the same technique data, tags,
 * counts, and discrepancy figures.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const GENERATED_DIR = path.join(REPO_ROOT, "content", "generated");

const FILES = [
  "techniques.json",
  "import-report.json",
  "appendix-reconciliation.json",
  "disclaimer.json",
  "html-discrepancy-report.json",
  "inconsistency-audit.json",
];

function stripVolatileFields(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripVolatileFields);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === "generatedAt") continue;
      out[k] = stripVolatileFields(v);
    }
    return out;
  }
  return value;
}

function loadNormalized(file: string): unknown | null {
  const full = path.join(GENERATED_DIR, file);
  if (!existsSync(full)) return null;
  return stripVolatileFields(JSON.parse(readFileSync(full, "utf-8")));
}

function main() {
  const before = new Map(FILES.map((f) => [f, loadNormalized(f)]));

  console.log("Re-running content ingestion pipeline...");
  execSync("npx tsx scripts/ingest/parse-docx.ts", { cwd: REPO_ROOT, stdio: "inherit" });
  execSync("npx tsx scripts/ingest/compare-html-source.ts", { cwd: REPO_ROOT, stdio: "inherit" });
  execSync("npx tsx scripts/ingest/audit-inconsistencies.ts", { cwd: REPO_ROOT, stdio: "inherit" });

  const after = new Map(FILES.map((f) => [f, loadNormalized(f)]));

  let drifted = false;
  for (const file of FILES) {
    const b = before.get(file);
    const a = after.get(file);
    const bStr = JSON.stringify(b, null, 2);
    const aStr = JSON.stringify(a, null, 2);
    if (bStr !== aStr) {
      drifted = true;
      console.error(`\nDRIFT DETECTED in ${file} (ignoring generatedAt):`);
      console.error(`  before length: ${bStr?.length ?? 0} chars, after length: ${aStr?.length ?? 0} chars`);
      // Print the first differing line for a quick signal without dumping the whole file.
      const bLines = bStr?.split("\n") ?? [];
      const aLines = aStr?.split("\n") ?? [];
      const max = Math.max(bLines.length, aLines.length);
      for (let i = 0; i < max; i++) {
        if (bLines[i] !== aLines[i]) {
          console.error(`  first difference at line ${i + 1}:`);
          console.error(`    before: ${bLines[i]}`);
          console.error(`    after:  ${aLines[i]}`);
          break;
        }
      }
    } else {
      console.log(`OK: ${file} is byte-identical (ignoring generatedAt).`);
    }
  }

  if (drifted) {
    console.error("\nContent generation is not deterministic, or committed content/generated/*.json is stale.");
    console.error("Run `npm run content:ingest` (and the compare/audit scripts) locally and commit the result.");
    process.exit(1);
  }

  console.log("\nNo drift: committed generated content matches a fresh ingestion run exactly.");
}

main();
