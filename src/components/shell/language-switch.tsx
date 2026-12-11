"use client";

import { useRouter } from "next/navigation";
import { setClientCookie, setDocumentLang } from "@/lib/browser";

export function LanguageSwitch({ current, label }: { current: string; label: string }) {
  const router = useRouter();
  function set(lang: string) {
    setClientCookie("toh_lang", lang);
    setDocumentLang(lang);
    router.refresh();
  }
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full border hairline p-1 text-sm">
      {[
        ["en", "English"],
        ["hi", "हिन्दी"],
      ].map(([code, name]) => (
        <button
          key={code}
          type="button"
          onClick={() => set(code)}
          aria-pressed={current === code}
          className={`rounded-full px-3 py-1.5 transition-colors ${current === code ? "bg-[var(--forest)] text-[var(--ivory-50)]" : "text-[var(--atmo-muted)] hover:text-[var(--atmo-ink)]"}`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
