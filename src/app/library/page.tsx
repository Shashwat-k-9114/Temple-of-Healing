import type { Metadata } from "next";
import { Suspense } from "react";
import { listAllTagsInUse, listPublishedTechniques } from "@/lib/content/techniques";
import { filterTechniques, parseLibrarySearchParams } from "@/lib/content/library-filters";
import { TechniqueCard } from "@/components/technique-card";
import { LibraryFiltersBar } from "@/components/library-filters-bar";

export const metadata: Metadata = {
  title: "Technique Library",
  description: "Search and filter all 67 alternative healing techniques across physical, mental, and emotional & spiritual categories.",
};

interface LibraryPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LibraryPage({ searchParams }: LibraryPageProps) {
  const sp = await searchParams;
  const filters = parseLibrarySearchParams(sp);

  const [allTechniques, allGoals] = await Promise.all([listPublishedTechniques(), listAllTagsInUse()]);
  const results = filterTechniques(allTechniques, filters);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <header className="mb-8">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass-600">The full collection</p>
        <h1 className="mt-2 font-display text-3xl text-ink-900 sm:text-4xl">Technique Library</h1>
        <p className="mt-3 max-w-2xl text-ink-500">
          All 67 techniques from the guide, drawn faithfully from the source document. Filter by category, touch comfort, or goal — or
          search directly.
        </p>
      </header>

      <Suspense>
        <LibraryFiltersBar availableGoals={allGoals.map((g) => g.slug)} />
      </Suspense>

      <p className="mt-6 text-sm text-ink-400" aria-live="polite">
        {results.length} of {allTechniques.length} techniques
      </p>

      {results.length === 0 ? (
        <div className="mt-10 rounded-lg border border-dashed border-[var(--color-line)] p-10 text-center">
          <p className="text-ink-500">No techniques match these filters.</p>
          <p className="mt-2 text-sm text-ink-400">Try clearing a filter or searching a broader term.</p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((t) => (
            <TechniqueCard key={t.id} technique={t} />
          ))}
        </div>
      )}
    </div>
  );
}
