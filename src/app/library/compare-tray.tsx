"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

/**
 * Compare selection, kept in sessionStorage (with an in-memory fallback) so it
 * survives filtering. Up to three techniques.
 */
type Item = { slug: string; name: string };
let memory: Item[] = [];
const listeners = new Set<() => void>();

function read(): Item[] {
  try {
    const raw = sessionStorage.getItem("toh_compare");
    return raw ? (JSON.parse(raw) as Item[]) : memory;
  } catch {
    return memory;
  }
}
let snapshot: Item[] = [];
let snapshotKey = "";
function getSnapshot(): Item[] {
  const items = read();
  const key = items.map((i) => i.slug).join(",");
  if (key !== snapshotKey) {
    snapshotKey = key;
    snapshot = items;
  }
  return snapshot;
}
function write(items: Item[]) {
  memory = items;
  try {
    sessionStorage.setItem("toh_compare", JSON.stringify(items));
  } catch {
    /* storage unavailable: memory only */
  }
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
const EMPTY: Item[] = [];
function useCompare() {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
}

export function CompareToggle({ slug, name }: Item) {
  const items = useCompare();
  const on = items.some((i) => i.slug === slug);
  const full = items.length >= 3 && !on;
  return (
    <button
      type="button"
      disabled={full}
      aria-pressed={on}
      onClick={() => write(on ? items.filter((i) => i.slug !== slug) : [...items, { slug, name }])}
      className="chip !min-h-9 shrink-0 !px-3 text-xs disabled:opacity-40"
      title={full ? "You can compare up to three" : undefined}
    >
      {on ? "Comparing" : "Compare"}
    </button>
  );
}

export function CompareTray() {
  const items = useCompare();
  if (items.length === 0) return null;
  return (
    <div className="fixed inset-x-3 bottom-[calc(var(--tabbar-h)+var(--safe-bottom)+0.75rem)] z-30 mx-auto max-w-2xl lg:bottom-6">
      <div className="surface flex flex-wrap items-center gap-3 px-4 py-3 shadow-[var(--shadow-lift)]">
        <p className="text-sm">
          <span className="font-semibold">Compare:</span> {items.map((i) => i.name).join(" · ")}
        </p>
        <div className="ml-auto flex gap-2">
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => write([])}>
            Clear
          </button>
          <Link href={`/library/compare?slugs=${items.map((i) => i.slug).join(",")}`} className={`btn btn-primary btn-sm ${items.length < 2 ? "pointer-events-none opacity-50" : ""}`} aria-disabled={items.length < 2}>
            Compare {items.length}
          </Link>
        </div>
      </div>
    </div>
  );
}


