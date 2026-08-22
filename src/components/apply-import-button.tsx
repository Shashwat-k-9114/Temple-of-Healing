"use client";

import { useState, useTransition } from "react";
import { runContentImport } from "@/lib/actions/admin";

export function ApplyImportButton() {
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="rounded-md bg-brass-500 px-4 py-2 text-sm font-semibold text-parchment-50 hover:bg-brass-600"
      >
        Apply this import
      </button>
    );
  }

  return (
    <div className="rounded-md border border-brass-500/40 bg-brass-500/5 p-4">
      <p className="text-sm text-ink-700">This replaces published technique content with the version shown above. Continue?</p>
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => {
              const r = await runContentImport();
              setResult(`Imported ${r.count} techniques.`);
              setConfirming(false);
            })
          }
          className="rounded-md bg-brass-500 px-4 py-2 text-sm font-semibold text-parchment-50 disabled:opacity-50"
        >
          Yes, apply import
        </button>
        <button type="button" onClick={() => setConfirming(false)} className="text-sm text-ink-500 underline">
          Cancel
        </button>
      </div>
      {result && <p className="mt-2 text-sm text-teal-600">{result}</p>}
    </div>
  );
}
