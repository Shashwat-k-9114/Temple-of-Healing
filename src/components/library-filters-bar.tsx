"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { CATEGORY_LABELS } from "@content/schema/technique";
import { TAG_LABELS } from "@/lib/content/tags";

const CATEGORIES = Object.keys(CATEGORY_LABELS) as (keyof typeof CATEGORY_LABELS)[];
const EVIDENCE = [
  ["ESTABLISHED", "Research-supported"],
  ["EMERGING", "Emerging"],
  ["INCONCLUSIVE", "Inconclusive"],
  ["TRADITIONAL", "Traditional"],
  ["UNSUPPORTED", "Claims unsupported"],
] as const;

export function LibraryFiltersBar({ availableGoals }: { availableGoals: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [showMore, setShowMore] = useState(false);

  const setParam = useCallback(
    (key: string, value: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) params.set(key, value);
      else params.delete(key);
      startTransition(() => router.push(`${pathname}?${params.toString()}`, { scroll: false }));
    },
    [pathname, router, searchParams]
  );

  // Typing updates the URL after a short pause (replace, not push, so the
  // back button isn't flooded). If the person follows a link before the pause
  // ends, the pending update is dropped so it can't override their navigation.
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    pending.current = setTimeout(() => {
      pending.current = null;
      if ((searchParams.get("q") ?? "") === q) return;
      const params = new URLSearchParams(searchParams.toString());
      if (q) params.set("q", q);
      else params.delete("q");
      startTransition(() => router.replace(`${pathname}?${params.toString()}`, { scroll: false }));
    }, 250);
    return () => {
      if (pending.current) clearTimeout(pending.current);
    };
  }, [q, searchParams, pathname, router]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (a && pending.current) {
        clearTimeout(pending.current);
        pending.current = null;
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  const category = searchParams.get("category");
  const touch = searchParams.get("touch");
  const goal = searchParams.get("goal");
  const evidence = searchParams.get("evidence");
  const sort = searchParams.get("sort") ?? "name";

  const activeChips: { key: string; label: string }[] = [];
  if (category) activeChips.push({ key: "category", label: CATEGORY_LABELS[category as keyof typeof CATEGORY_LABELS] ?? category });
  if (evidence) activeChips.push({ key: "evidence", label: EVIDENCE.find(([k]) => k === evidence)?.[1] ?? evidence });
  if (touch) activeChips.push({ key: "touch", label: touch === "hands-on" ? "Hands-on" : "No touch" });
  if (goal) activeChips.push({ key: "goal", label: TAG_LABELS[goal] ?? goal });
  if (q) activeChips.push({ key: "q", label: `“${q}”` });

  return (
    <div className="space-y-5">
      <div>
        <label htmlFor="library-search" className="sr-only">
          Search techniques
        </label>
        <input id="library-search" type="search" value={q} placeholder="Search by name, origin, or description…" className="field max-w-xl" onChange={(e) => setQ(e.target.value)} />
      </div>

      <div role="tablist" aria-label="Filter by category" className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        <button type="button" role="tab" aria-selected={!category} onClick={() => setParam("category", null)} className="chip shrink-0">
          All traditions
        </button>
        {CATEGORIES.map((c) => (
          <button key={c} type="button" role="tab" aria-selected={category === c} onClick={() => setParam("category", category === c ? null : c)} className="chip shrink-0">
            {CATEGORY_LABELS[c]}
          </button>
        ))}
      </div>

      <button type="button" className="btn btn-outline btn-sm lg:hidden" aria-expanded={showMore} aria-controls="library-refine" onClick={() => setShowMore(!showMore)}>
        Refine{[evidence, goal, touch].filter(Boolean).length ? ` · ${[evidence, goal, touch].filter(Boolean).length} active` : ""}
      </button>
      <div id="library-refine" className={`${showMore ? "grid" : "hidden"} gap-3 sm:grid-cols-2 lg:grid lg:grid-cols-4`}>
        <div>
          <label htmlFor="f-evidence" className="label">
            Evidence
          </label>
          <select id="f-evidence" className="field" value={evidence ?? ""} onChange={(e) => setParam("evidence", e.target.value || null)}>
            <option value="">Any classification</option>
            {EVIDENCE.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-goal" className="label">
            Goal
          </label>
          <select id="f-goal" className="field" value={goal ?? ""} onChange={(e) => setParam("goal", e.target.value || null)}>
            <option value="">Any goal</option>
            {availableGoals.map((g) => (
              <option key={g} value={g}>
                {TAG_LABELS[g] ?? g}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-touch" className="label">
            Touch
          </label>
          <select id="f-touch" className="field" value={touch ?? ""} onChange={(e) => setParam("touch", e.target.value || null)}>
            <option value="">Either</option>
            <option value="no-touch">No touch</option>
            <option value="hands-on">Hands-on</option>
          </select>
        </div>
        <div>
          <label htmlFor="f-sort" className="label">
            Sort
          </label>
          <select id="f-sort" className="field" value={sort} onChange={(e) => setParam("sort", e.target.value)}>
            <option value="name">A–Z</option>
            <option value="evidence">By evidence</option>
            <option value="category">By category</option>
          </select>
        </div>
      </div>

      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
          {activeChips.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => {
                if (c.key === "q") setQ("");
                setParam(c.key, null);
              }}
              className="badge !text-sm hover:border-[var(--atmo-accent)]"
              aria-label={`Remove filter ${c.label}`}
            >
              {c.label} <span aria-hidden="true">×</span>
            </button>
          ))}
          <button
            type="button"
            className="text-sm text-[var(--atmo-muted)] underline underline-offset-4"
            onClick={() => {
              setQ("");
              startTransition(() => router.push(pathname, { scroll: false }));
            }}
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
