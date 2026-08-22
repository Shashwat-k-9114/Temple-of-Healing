"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { setPathItemStatus, removePathItem } from "@/lib/actions/path-items";

type Status = "PLANNED" | "TRIED" | "PAUSED" | "COMPLETED" | null;

export function SaveTechniqueButton({
  techniqueId,
  isSignedIn,
  initialStatus,
}: {
  techniqueId: string;
  isSignedIn: boolean;
  initialStatus: Status;
}) {
  const [status, setStatus] = useState<Status>(initialStatus);
  const [isPending, startTransition] = useTransition();

  if (!isSignedIn) {
    return (
      <Link href="/sign-in" className="rounded-md bg-brass-500 px-4 py-2 text-sm font-medium text-parchment-50 hover:bg-brass-600">
        Sign in to save this
      </Link>
    );
  }

  if (!status) {
    return (
      <button
        type="button"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            await setPathItemStatus(techniqueId, "PLANNED");
            setStatus("PLANNED");
          })
        }
        className="rounded-md bg-brass-500 px-4 py-2 text-sm font-medium text-parchment-50 hover:bg-brass-600 disabled:opacity-60"
      >
        Save to my path
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <label className="sr-only" htmlFor="path-status">
        Status
      </label>
      <select
        id="path-status"
        value={status}
        disabled={isPending}
        onChange={(e) =>
          startTransition(async () => {
            const next = e.target.value as Exclude<Status, null>;
            await setPathItemStatus(techniqueId, next);
            setStatus(next);
          })
        }
        className="rounded-md border border-[var(--color-line)] bg-parchment-50 px-3 py-2 text-sm"
      >
        <option value="PLANNED">Planned</option>
        <option value="TRIED">Tried</option>
        <option value="PAUSED">Paused</option>
        <option value="COMPLETED">Completed</option>
      </select>
      <button
        type="button"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            await removePathItem(techniqueId);
            setStatus(null);
          })
        }
        className="text-sm text-ink-400 hover:text-ember-600"
      >
        Remove
      </button>
    </div>
  );
}
