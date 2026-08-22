import { readFileSync } from "node:fs";
import vm from "node:vm";

/**
 * Extracts the literal `const TECHNIQUES = [ ... ]` array from index.html as
 * real JS values (not a best-effort regex over the source text). The array
 * is a plain, static data literal (verified: no arrow functions, template
 * literals, or calls inside it), so it's safe to isolate the exact bracket
 * span with a string-aware scanner and evaluate just that slice in a fresh
 * VM context — this correctly handles the actual object shape (multi-line,
 * double-quoted, trailing commas, nested `symptoms` arrays) instead of
 * assuming a single-line/single-quoted shape that doesn't match the file.
 *
 * Auxiliary UI options — e.g. the "Something not listed here" entry
 * `.concat()`-ed onto a *separate* `options` array for the experience-log
 * picker at runtime — are never part of this literal and are therefore
 * never included by this extractor. See findAuxiliaryPickerOptions below,
 * which detects and reports them separately so they can never be
 * miscounted as techniques.
 */

export interface HtmlTechnique {
  id: string;
  name: string;
  category?: string;
  origin?: string;
  [key: string]: unknown;
}

function findMatchingBracketEnd(source: string, openIndex: number): number {
  let depth = 0;
  let inString: '"' | "'" | "`" | null = null;
  for (let i = openIndex; i < source.length; i++) {
    const ch = source[i];
    if (inString) {
      if (ch === "\\") {
        i++; // skip escaped char
        continue;
      }
      if (ch === inString) inString = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      inString = ch as '"' | "'" | "`";
      continue;
    }
    if (ch === "[") depth++;
    else if (ch === "]") {
      depth--;
      if (depth === 0) return i;
    }
  }
  throw new Error("Unbalanced brackets while scanning TECHNIQUES array literal");
}

export function extractHtmlTechniques(htmlSource: string): HtmlTechnique[] {
  const marker = "const TECHNIQUES = ";
  const markerIndex = htmlSource.indexOf(marker);
  if (markerIndex === -1) {
    throw new Error('Could not find "const TECHNIQUES = " in index.html — has the prototype been restructured?');
  }
  const openBracket = htmlSource.indexOf("[", markerIndex);
  if (openBracket === -1) throw new Error("Expected an array literal after `const TECHNIQUES = `");
  const closeBracket = findMatchingBracketEnd(htmlSource, openBracket);
  const literal = htmlSource.slice(openBracket, closeBracket + 1);

  const sandbox: { __result?: unknown } = {};
  vm.createContext(sandbox);
  vm.runInContext(`__result = (${literal});`, sandbox, { timeout: 2000 });

  const result = sandbox.__result;
  if (!Array.isArray(result)) {
    throw new Error("TECHNIQUES literal did not evaluate to an array");
  }
  for (const entry of result) {
    if (
      typeof entry !== "object" ||
      entry === null ||
      typeof (entry as HtmlTechnique).id !== "string" ||
      typeof (entry as HtmlTechnique).name !== "string"
    ) {
      throw new Error(`Unexpected TECHNIQUES entry shape: ${JSON.stringify(entry).slice(0, 200)}`);
    }
  }
  return result as HtmlTechnique[];
}

export interface AuxiliaryPickerOption {
  id: string;
  name: string;
  /** Where in the source this was found, for auditability. */
  context: string;
}

/**
 * Finds UI picker options that are concatenated onto (not part of) the
 * TECHNIQUES array — e.g. `TECHNIQUES.map(...).concat([{ id: "other",
 * name: "Something not listed here" }])` for the experience-log picker.
 * These are explicitly NOT techniques and must never be counted as one.
 */
export function findAuxiliaryPickerOptions(htmlSource: string): AuxiliaryPickerOption[] {
  const found: AuxiliaryPickerOption[] = [];
  const concatRe = /\.concat\(\s*\[([\s\S]*?)\]\s*\)/g;
  let match: RegExpExecArray | null;
  while ((match = concatRe.exec(htmlSource))) {
    const block = match[1];
    const entryRe = /\{\s*id:\s*"([^"]*)"\s*,\s*name:\s*"([^"]*)"\s*\}/g;
    let entryMatch: RegExpExecArray | null;
    while ((entryMatch = entryRe.exec(block))) {
      found.push({ id: entryMatch[1], name: entryMatch[2], context: match[0].slice(0, 120) });
    }
  }
  return found;
}

function isMainModule(): boolean {
  const arg1 = process.argv[1]?.replace(/\\/g, "/").toLowerCase();
  const selfUrl = import.meta.url.toLowerCase();
  return Boolean(arg1) && selfUrl.endsWith(arg1!.replace(/^[a-z]:/, ""));
}

if (isMainModule()) {
  const html = readFileSync(process.argv[2] ?? "index.html", "utf-8");
  const techniques = extractHtmlTechniques(html);
  const auxiliary = findAuxiliaryPickerOptions(html);
  console.log(`TECHNIQUES array: ${techniques.length} real records`);
  console.log(`Auxiliary picker options found (never counted as techniques): ${auxiliary.length}`);
  for (const a of auxiliary) console.log(`  - ${JSON.stringify(a)}`);
}
