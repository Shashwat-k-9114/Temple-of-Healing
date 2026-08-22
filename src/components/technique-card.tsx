import Link from "next/link";
import type { TechniqueSummary } from "@/lib/content/techniques";
import { CATEGORY_LABELS } from "@content/schema/technique";
import { TAG_LABELS } from "@/lib/content/tags";

export function TechniqueCard({ technique }: { technique: TechniqueSummary }) {
  return (
    <Link
      href={`/library/${technique.slug}`}
      className="group flex flex-col rounded-lg border border-[var(--color-line)] bg-parchment-50 p-5 transition-colors hover:border-brass-500 focus-visible:border-brass-500"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[0.65rem] uppercase tracking-wide text-brass-600">{CATEGORY_LABELS[technique.category]}</span>
        <span className="font-mono text-[0.65rem] uppercase tracking-wide text-ink-400">
          {technique.touchLevel === "hands-on" ? "Hands-on" : "No touch"}
        </span>
      </div>
      <h3 className="mt-2 font-display text-xl text-ink-900 group-hover:text-brass-600">{technique.name}</h3>
      <p className="mt-1 text-xs text-ink-400">{technique.origin}</p>
      <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-500">{technique.overview}</p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {technique.tags.slice(0, 3).map((tag) => (
          <span key={tag} className="rounded-full bg-parchment-200 px-2.5 py-0.5 text-[0.65rem] text-ink-700">
            {TAG_LABELS[tag] ?? tag}
          </span>
        ))}
      </div>
      <p className="mt-4 font-mono text-[0.65rem] uppercase tracking-wide text-ink-400">{technique.durationFrequency}</p>
    </Link>
  );
}
