"use client";

import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { reorderPathItems, removePathItem, setPathItemStatus } from "@/lib/actions/path-items";

export interface PathListItem {
  techniqueId: string;
  slug: string;
  name: string;
  status: "PLANNED" | "TRIED" | "PAUSED" | "COMPLETED";
  intention: string | null;
}

export function PathList({ items }: { items: PathListItem[] }) {
  const [optimisticItems, setOptimisticItems] = useOptimistic(items);
  const [, startTransition] = useTransition();

  function move(index: number, direction: -1 | 1) {
    const next = [...optimisticItems];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    startTransition(async () => {
      setOptimisticItems(next);
      await reorderPathItems(next.map((i) => i.techniqueId));
    });
  }

  if (optimisticItems.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[var(--color-line)] p-8 text-center">
        <p className="text-ink-500">No techniques saved yet.</p>
        <Link href="/library" className="mt-2 inline-block text-sm font-medium text-teal-600 hover:underline">
          Browse the library →
        </Link>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {optimisticItems.map((item, index) => (
        <li key={item.techniqueId} className="flex items-center gap-3 rounded-lg border border-[var(--color-line)] bg-parchment-50 p-4">
          <div className="flex flex-col gap-0.5">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => move(index, -1)}
              aria-label={`Move ${item.name} up`}
              className="text-ink-400 hover:text-ink-900 disabled:opacity-20"
            >
              ▲
            </button>
            <button
              type="button"
              disabled={index === optimisticItems.length - 1}
              onClick={() => move(index, 1)}
              aria-label={`Move ${item.name} down`}
              className="text-ink-400 hover:text-ink-900 disabled:opacity-20"
            >
              ▼
            </button>
          </div>

          <div className="min-w-0 flex-1">
            <Link href={`/library/${item.slug}`} className="font-display text-lg text-ink-900 hover:text-brass-600">
              {item.name}
            </Link>
            {item.intention && <p className="mt-0.5 truncate text-sm text-ink-400">{item.intention}</p>}
          </div>

          <select
            value={item.status}
            onChange={(e) => startTransition(() => setPathItemStatus(item.techniqueId, e.target.value as PathListItem["status"]))}
            className="rounded-md border border-[var(--color-line)] bg-parchment-50 px-2 py-1.5 text-sm"
          >
            <option value="PLANNED">Planned</option>
            <option value="TRIED">Tried</option>
            <option value="PAUSED">Paused</option>
            <option value="COMPLETED">Completed</option>
          </select>

          <button
            type="button"
            onClick={() => startTransition(() => removePathItem(item.techniqueId))}
            className="text-sm text-ink-400 hover:text-ember-600"
          >
            Remove
          </button>
        </li>
      ))}
    </ul>
  );
}
