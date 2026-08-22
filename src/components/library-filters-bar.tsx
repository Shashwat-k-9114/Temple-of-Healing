"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";
import { CATEGORY_LABELS } from "@content/schema/technique";
import { TAG_LABELS } from "@/lib/content/tags";

const CATEGORIES = Object.keys(CATEGORY_LABELS) as (keyof typeof CATEGORY_LABELS)[];

export function LibraryFiltersBar({ availableGoals }: { availableGoals: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  const setParam = useCallback(
    (key: string, value: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) params.set(key, value);
      else params.delete(key);
      startTransition(() => {
        router.push(`${pathname}?${params.toString()}`, { scroll: false });
      });
    },
    [pathname, router, searchParams]
  );

  const q = searchParams.get("q") ?? "";
  const category = searchParams.get("category");
  const touch = searchParams.get("touch");
  const goal = searchParams.get("goal");

  const activeChips: { key: string; label: string }[] = [];
  if (category) activeChips.push({ key: "category", label: CATEGORY_LABELS[category as keyof typeof CATEGORY_LABELS] ?? category });
  if (touch) activeChips.push({ key: "touch", label: touch === "hands-on" ? "Hands-on" : "No touch" });
  if (goal) activeChips.push({ key: "goal", label: TAG_LABELS[goal] ?? goal });
  if (q) activeChips.push({ key: "q", label: `“${q}”` });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label htmlFor="library-search" className="sr-only">
          Search techniques
        </label>
        <input
          id="library-search"
          type="search"
          defaultValue={q}
          placeholder="Search by name, origin, or description…"
          className="w-full rounded-md border border-[var(--color-line)] bg-parchment-50 px-4 py-2 text-sm text-ink-700 placeholder:text-ink-400 focus:border-brass-500 sm:max-w-sm"
          onChange={(e) => setParam("q", e.target.value || null)}
        />

        <div role="tablist" aria-label="Filter by category" className="flex flex-wrap gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={!category}
            onClick={() => setParam("category", null)}
            className={`rounded-full px-3 py-1.5 text-xs font-mono uppercase tracking-wide transition-colors ${
              !category ? "bg-ink-900 text-parchment-50" : "bg-parchment-200 text-ink-700 hover:bg-parchment-300"
            }`}
          >
            All
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              onClick={() => setParam("category", category === cat ? null : cat)}
              className={`rounded-full px-3 py-1.5 text-xs font-mono uppercase tracking-wide transition-colors ${
                category === cat ? "bg-ink-900 text-parchment-50" : "bg-parchment-200 text-ink-700 hover:bg-parchment-300"
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2 text-ink-500">
          Touch:
          <select
            value={touch ?? ""}
            onChange={(e) => setParam("touch", e.target.value || null)}
            className="rounded-md border border-[var(--color-line)] bg-parchment-50 px-2 py-1"
          >
            <option value="">Any</option>
            <option value="hands-on">Hands-on</option>
            <option value="no-touch">No touch</option>
          </select>
        </label>

        <label className="flex items-center gap-2 text-ink-500">
          Goal:
          <select
            value={goal ?? ""}
            onChange={(e) => setParam("goal", e.target.value || null)}
            className="rounded-md border border-[var(--color-line)] bg-parchment-50 px-2 py-1"
          >
            <option value="">Any</option>
            {availableGoals.map((g) => (
              <option key={g} value={g}>
                {TAG_LABELS[g] ?? g}
              </option>
            ))}
          </select>
        </label>
      </div>

      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-400">Active filters:</span>
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setParam(chip.key, null)}
              className="flex items-center gap-1 rounded-full bg-teal-500/10 px-3 py-1 text-xs text-teal-600 hover:bg-teal-500/20"
            >
              {chip.label}
              <span aria-hidden="true">×</span>
              <span className="sr-only">Remove filter</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => router.push(pathname, { scroll: false })}
            className="text-xs font-mono uppercase tracking-wide text-ink-400 hover:text-ink-700"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
