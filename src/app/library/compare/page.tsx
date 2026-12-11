import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { CATEGORY_LABELS } from "@content/schema/technique";
import { categoryToSlug } from "@/lib/content/techniques";
import { Container, EmptyState, EvidenceBadge, PageHeader } from "@/components/ui/kit";

export const metadata: Metadata = { title: "Compare traditions" };

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ slugs?: string }> }) {
  const { slugs } = await searchParams;
  const list = (slugs ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 3);
  const items = list.length ? await prisma.technique.findMany({ where: { slug: { in: list }, publishState: "PUBLISHED" } }) : [];
  items.sort((a, b) => list.indexOf(a.slug) - list.indexOf(b.slug));

  const rows: { label: string; render: (t: (typeof items)[number]) => React.ReactNode }[] = [
    { label: "Category", render: (t) => CATEGORY_LABELS[categoryToSlug(t.category)] },
    { label: "Evidence", render: (t) => <EvidenceBadge level={t.evidenceLevel} supervision={t.supervisionRequired} /> },
    { label: "Evidence summary", render: (t) => t.evidenceSummary ?? <span className="text-[var(--atmo-muted)]">Not yet reviewed against research.</span> },
    { label: "Origin", render: (t) => t.origin },
    { label: "Overview", render: (t) => t.overview },
    { label: "Duration & frequency", render: (t) => t.durationFrequency },
    { label: "Traditionally used for", render: (t) => (t.symptoms as string[]).slice(0, 5).join("; ") },
    { label: "Key precautions", render: (t) => (t.precautions as string[]).slice(0, 4).join("; ") },
  ];

  return (
    <Container className="pb-24 pt-10 md:pt-16">
      <PageHeader eyebrow="Temple Wisdom" title="Side by side" lede="Compare traditions on the same terms — including what the evidence does and doesn't show." />
      {items.length < 2 ? (
        <div className="mt-10">
          <EmptyState title="Choose two or three traditions to compare." body="Use the Compare buttons in the library." action={<Link href="/library" className="btn btn-primary">Open the library</Link>} />
        </div>
      ) : (
        <div className="scrollbar-none mt-10 overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse text-left align-top text-[0.95rem]">
            <caption className="sr-only">Comparison of {items.map((i) => i.name).join(", ")}</caption>
            <thead>
              <tr>
                <th scope="col" className="w-44 border-b hairline py-4 pr-4" />
                {items.map((t) => (
                  <th key={t.id} scope="col" className="border-b hairline px-4 py-4 align-bottom">
                    <Link href={`/library/${t.slug}`} className="font-display text-xl font-normal hover:underline">
                      {t.name}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label}>
                  <th scope="row" className="border-b hairline py-4 pr-4 align-top text-xs font-semibold uppercase tracking-[0.12em] text-[var(--atmo-muted)]">
                    {r.label}
                  </th>
                  {items.map((t) => (
                    <td key={t.id} className="border-b hairline px-4 py-4 align-top leading-relaxed">
                      {r.render(t)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Container>
  );
}
