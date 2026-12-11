import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { listAllTagsInUse, listPublishedTechniques } from "@/lib/content/techniques";
import { filterTechniques, parseLibrarySearchParams } from "@/lib/content/library-filters";
import { CATEGORY_LABELS } from "@content/schema/technique";
import { LibraryFiltersBar } from "@/components/library-filters-bar";
import { Container, EmptyState, EvidenceBadge, PageHeader } from "@/components/ui/kit";
import { CompareTray, CompareToggle } from "./compare-tray";

export const metadata: Metadata = {
  title: "Temple Wisdom — the library",
  description: "Sixty-seven of India's healing traditions, described faithfully and classified honestly by evidence.",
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
    <Container className="pb-24 pt-10 md:pt-16">
      <PageHeader
        eyebrow="Temple Wisdom"
        title="The library of traditions"
        lede={
          <>
            {allTechniques.length} practices from India and beyond, described faithfully from our source guide — and classified honestly.{" "}
            <Link href="/studios/how-we-classify-evidence" className="underline decoration-[var(--brass)] underline-offset-4">
              How we classify evidence
            </Link>
            .
          </>
        }
      />

      <div className="mt-10">
        <Suspense>
          <LibraryFiltersBar availableGoals={allGoals.map((g) => g.slug)} />
        </Suspense>
      </div>

      <p className="mt-8 text-sm text-[var(--atmo-muted)]" aria-live="polite">
        {results.length} of {allTechniques.length} techniques
      </p>

      {results.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="No techniques match these filters." body="Try clearing a filter or searching a broader term." />
        </div>
      ) : (
        <ul className="mt-4 divide-y hairline border-y hairline">
          {results.map((t) => (
            <li key={t.id} className="grid grid-cols-[1fr_auto] items-start gap-4 py-5 md:grid-cols-[1fr_15rem_auto] md:items-center">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--atmo-muted)]">{CATEGORY_LABELS[t.category]}</p>
                <Link href={`/library/${t.slug}`} className="mt-1 block font-display text-[1.35rem] leading-snug hover:underline hover:decoration-[var(--brass)] hover:underline-offset-4">
                  {t.name}
                </Link>
                <p className="mt-1 line-clamp-2 max-w-2xl text-[0.93rem] text-[var(--atmo-muted)]">{t.overview}</p>
                <div className="mt-2 md:hidden">
                  <EvidenceBadge level={t.evidenceLevel ?? "TRADITIONAL"} supervision={t.supervisionRequired} />
                </div>
              </div>
              <div className="hidden md:block">
                <EvidenceBadge level={t.evidenceLevel ?? "TRADITIONAL"} supervision={t.supervisionRequired} />
              </div>
              <CompareToggle slug={t.slug} name={t.name} />
            </li>
          ))}
        </ul>
      )}
      <CompareTray />
    </Container>
  );
}
