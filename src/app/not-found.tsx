import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass-600">404</p>
      <h1 className="mt-2 font-display text-3xl text-ink-900">This page could not be found.</h1>
      <p className="mt-3 text-ink-500">It may have been moved, or the link may be out of date.</p>
      <div className="mt-6 flex gap-4">
        <Link href="/" className="btn btn-primary">
          Go home
        </Link>
        <Link
          href="/library"
          className="btn btn-outline"
        >
          Browse the library
        </Link>
      </div>
    </div>
  );
}
