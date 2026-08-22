"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-ember-600">Something went wrong</p>
      <h1 className="mt-2 font-display text-3xl text-ink-900">This page hit an unexpected error.</h1>
      <p className="mt-3 text-ink-500">Nothing you did caused this. You can try again, or head back home.</p>
      <div className="mt-6 flex gap-4">
        <button onClick={reset} className="rounded-md bg-brass-500 px-5 py-2.5 text-sm font-semibold text-parchment-50 hover:bg-brass-600">
          Try again
        </button>
        <Link href="/" className="rounded-md border border-ink-500/30 px-5 py-2.5 text-sm font-medium text-ink-700 hover:border-ink-500">
          Go home
        </Link>
      </div>
    </div>
  );
}
