import Link from "next/link";
import { GUIDE_INTRO_DISCLAIMER } from "@content/schema/technique";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-[var(--color-line)] bg-parchment-50">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <p className="max-w-3xl text-sm leading-relaxed text-ink-500">{GUIDE_INTRO_DISCLAIMER}</p>
        <p className="mt-3 max-w-3xl text-sm font-medium text-ember-600">
          This is educational information, not medical advice, and Temple of Healing does not diagnose conditions or replace a qualified
          clinician. If you are experiencing a medical emergency, contact local emergency services.
        </p>
        <nav aria-label="Footer" className="mt-6 flex flex-wrap gap-x-6 gap-y-2 font-mono text-xs uppercase tracking-wide text-ink-400">
          <Link href="/library" className="hover:text-ink-700">
            Library
          </Link>
          <Link href="/settings" className="hover:text-ink-700">
            Privacy &amp; settings
          </Link>
          <Link href="/about" className="hover:text-ink-700">
            About this guide
          </Link>
        </nav>
      </div>
    </footer>
  );
}
