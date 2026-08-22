"use client";

import { useTransition } from "react";
import { deleteReadingMedia } from "@/lib/actions/readings";

export function DeleteReadingButton({ assetId }: { assetId: string }) {
  const [isPending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => startTransition(() => deleteReadingMedia(assetId))}
      className="text-sm text-ink-400 hover:text-ember-600 disabled:opacity-50"
    >
      Delete
    </button>
  );
}
