"use client";

import { useState, useTransition } from "react";
import { deleteJournalEntry } from "@/lib/actions/journal";

export function DeleteJournalEntryButton({ entryId }: { entryId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="text-sm text-ink-400 hover:text-ember-600">
        Delete entry
      </button>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-md border border-ember-500/40 bg-ember-500/5 px-3 py-2">
      <span className="text-sm text-ember-600">Delete this entry permanently?</span>
      <button
        type="button"
        disabled={isPending}
        onClick={() => startTransition(() => deleteJournalEntry(entryId))}
        className="text-sm font-semibold text-ember-600 underline disabled:opacity-50"
      >
        Yes, delete
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="text-sm text-ink-500 underline">
        Cancel
      </button>
    </div>
  );
}
