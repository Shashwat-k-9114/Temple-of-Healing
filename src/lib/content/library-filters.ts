import type { TechniqueSummary } from "./techniques";

export interface LibraryFilters {
  q?: string;
  category?: "physical" | "mental" | "emotional_spiritual";
  touch?: "hands-on" | "no-touch";
  goal?: string;
  evidence?: string;
  sort?: "relevance" | "name" | "category" | "evidence";
}

export const EVIDENCE_ORDER = ["ESTABLISHED", "EMERGING", "INCONCLUSIVE", "TRADITIONAL", "UNSUPPORTED"];

export function parseLibrarySearchParams(sp: Record<string, string | string[] | undefined>): LibraryFilters {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return {
    q: first(sp.q)?.trim() || undefined,
    category: first(sp.category) as LibraryFilters["category"],
    touch: first(sp.touch) as LibraryFilters["touch"],
    goal: first(sp.goal) || undefined,
    evidence: EVIDENCE_ORDER.includes(first(sp.evidence) ?? "") ? first(sp.evidence) : undefined,
    sort: (first(sp.sort) as LibraryFilters["sort"]) ?? "name",
  };
}

export function filterTechniques(techniques: TechniqueSummary[], filters: LibraryFilters): TechniqueSummary[] {
  let result = techniques;

  if (filters.category) {
    result = result.filter((t) => t.category === filters.category);
  }
  if (filters.touch) {
    result = result.filter((t) => t.touchLevel === filters.touch);
  }
  if (filters.goal) {
    result = result.filter((t) => t.tags.includes(filters.goal!));
  }
  if (filters.evidence) {
    result = result.filter((t) => (t.evidenceLevel ?? "TRADITIONAL") === filters.evidence);
  }
  if (filters.q) {
    const q = filters.q.toLowerCase();
    result = result.filter(
      (t) => t.name.toLowerCase().includes(q) || t.overview.toLowerCase().includes(q) || t.origin.toLowerCase().includes(q)
    );
  }

  const sorted = [...result];
  if (filters.sort === "evidence") {
    sorted.sort((a, b) => EVIDENCE_ORDER.indexOf(a.evidenceLevel ?? "TRADITIONAL") - EVIDENCE_ORDER.indexOf(b.evidenceLevel ?? "TRADITIONAL") || a.name.localeCompare(b.name));
  } else if (filters.sort === "category") {
    sorted.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  } else {
    sorted.sort((a, b) => a.name.localeCompare(b.name));
  }

  return sorted;
}
