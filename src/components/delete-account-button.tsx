"use client";

import { useState, useTransition } from "react";
import { deleteAccount } from "@/lib/actions/settings";

export function DeleteAccountButton() {
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [isPending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="rounded-md border border-ember-500 px-4 py-2 text-sm font-medium text-ember-600 hover:bg-ember-500/10"
      >
        Delete my account
      </button>
    );
  }

  return (
    <div className="rounded-lg border border-ember-500 bg-ember-500/5 p-4">
      <p className="text-sm text-ember-600">
        This permanently deletes your account, saved path, journal entries, and uploaded media. This cannot be undone. Type{" "}
        <strong>DELETE</strong> to confirm.
      </p>
      <input
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        className="mt-2 rounded-md border border-ember-500/40 bg-parchment-50 px-3 py-1.5 text-sm"
      />
      <div className="mt-3 flex gap-3">
        <button
          type="button"
          disabled={typed !== "DELETE" || isPending}
          onClick={() => startTransition(() => deleteAccount())}
          className="rounded-md bg-ember-500 px-4 py-2 text-sm font-semibold text-parchment-50 disabled:opacity-40"
        >
          Permanently delete
        </button>
        <button type="button" onClick={() => setConfirming(false)} className="text-sm text-ink-500 underline">
          Cancel
        </button>
      </div>
    </div>
  );
}
