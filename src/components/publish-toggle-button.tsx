"use client";

import { useTransition } from "react";
import { toggleTechniquePublishState } from "@/lib/actions/admin";

export function PublishToggleButton({ techniqueId, publishState }: { techniqueId: string; publishState: "PUBLISHED" | "DRAFT" }) {
  const [isPending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => startTransition(() => toggleTechniquePublishState(techniqueId))}
      className={`rounded-full px-3 py-1 text-xs font-mono uppercase tracking-wide disabled:opacity-50 ${
        publishState === "PUBLISHED" ? "bg-teal-500/10 text-teal-600" : "bg-parchment-200 text-ink-500"
      }`}
    >
      {publishState === "PUBLISHED" ? "Published" : "Draft"}
    </button>
  );
}
