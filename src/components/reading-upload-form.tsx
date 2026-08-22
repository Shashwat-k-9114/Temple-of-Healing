"use client";

import { useState } from "react";

export function ReadingUploadForm({ action, accept, label }: { action: (formData: FormData) => void; accept: string; label: string }) {
  const [consented, setConsented] = useState(false);

  return (
    <form action={action} className="space-y-3 rounded-lg border border-[var(--color-line)] bg-parchment-50 p-4">
      <input type="file" name="file" accept={accept} required className="max-w-full text-sm text-ink-500" />
      <label className="flex items-start gap-2 text-sm text-ink-500">
        <input type="checkbox" name="consent" checked={consented} onChange={(e) => setConsented(e.target.checked)} className="mt-0.5" />I
        understand this file is stored privately as reference material only — it is not analyzed, and I can delete it at any time.
      </label>
      <button
        type="submit"
        disabled={!consented}
        className="rounded-md bg-brass-500 px-4 py-2 text-sm font-semibold text-parchment-50 hover:bg-brass-600 disabled:opacity-40"
      >
        Upload {label}
      </button>
    </form>
  );
}
