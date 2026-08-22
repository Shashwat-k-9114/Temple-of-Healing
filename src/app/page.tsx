import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { GuideAvatar } from "@/components/guide-avatar";
import { CATEGORY_LABELS, CATEGORY_EXPECTED_COUNTS } from "@content/schema/technique";

export default async function HomePage() {
  const session = await auth();

  const [inProgressIntake, savedCount, recentJournal] = session
    ? await Promise.all([
        prisma.guidedIntake.findFirst({ where: { userId: session.user.id, status: "IN_PROGRESS" }, orderBy: { updatedAt: "desc" } }),
        prisma.pathItem.count({ where: { userId: session.user.id } }),
        prisma.journalEntry.findFirst({ where: { userId: session.user.id }, orderBy: { entryDate: "desc" } }),
      ])
    : [null, 0, null];

  return (
    <div>
      <section className="relative overflow-hidden bg-parchment-100">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_auto] lg:py-24">
          <div className="max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass-600">A quiet reference, not a diagnosis</p>
            <h1 className="mt-4 font-display text-4xl leading-tight text-ink-900 sm:text-5xl">
              Sixty-seven healing traditions, explained plainly and held with care.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-500">
              Temple of Healing is an editorial library of physical, mental, and emotional &amp; spiritual healing techniques practiced in
              India — what each one is, what a session involves, and what its own precautions say. A guide can help you find a starting
              point. Nothing here diagnoses, prescribes, or replaces a doctor.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                href="/guided"
                className="rounded-md bg-brass-500 px-6 py-3 text-sm font-semibold uppercase tracking-wide text-parchment-50 hover:bg-brass-600 transition-colors"
              >
                Begin guided discovery
              </Link>
              <Link
                href="/library"
                className="rounded-md border border-ink-500/30 px-6 py-3 text-sm font-semibold uppercase tracking-wide text-ink-700 hover:border-ink-500 transition-colors"
              >
                Browse all 67 techniques
              </Link>
              {inProgressIntake && (
                <Link
                  href={`/guided?resume=${inProgressIntake.id}`}
                  className="rounded-md border border-teal-500/40 px-6 py-3 text-sm font-semibold uppercase tracking-wide text-teal-600 hover:border-teal-500 transition-colors"
                >
                  Resume your saved path
                </Link>
              )}
            </div>

            {session && (
              <p className="mt-6 text-sm text-ink-400">
                Welcome back{session.user.name ? `, ${session.user.name}` : ""}. You have {savedCount} saved technique
                {savedCount === 1 ? "" : "s"}
                {recentJournal ? ", and a journal entry waiting to be revisited." : "."}
              </p>
            )}
          </div>

          <div className="hidden justify-self-center lg:block">
            <div className="relative h-[420px] w-[320px] overflow-hidden rounded-lg shadow-[var(--shadow-soft)]">
              <GuideAvatar variant="hero" className="h-full w-full" />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="font-display text-2xl text-ink-900">Three domains, one library</h2>
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
          {(Object.keys(CATEGORY_LABELS) as (keyof typeof CATEGORY_LABELS)[]).map((cat) => (
            <Link
              key={cat}
              href={`/library?category=${cat}`}
              className="rounded-lg border border-[var(--color-line)] bg-parchment-50 p-6 transition-colors hover:border-brass-500"
            >
              <p className="font-mono text-xs uppercase tracking-wide text-brass-600">{CATEGORY_EXPECTED_COUNTS[cat]} techniques</p>
              <h3 className="mt-2 font-display text-xl text-ink-900">{CATEGORY_LABELS[cat]}</h3>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="rounded-lg border border-[var(--color-line)] bg-parchment-50 p-8">
          <h2 className="font-display text-2xl text-ink-900">What this is — and isn&apos;t</h2>
          <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <h3 className="font-mono text-xs uppercase tracking-wide text-teal-600">This is</h3>
              <ul className="mt-2 space-y-2 text-ink-500">
                <li>An educational reference for traditional and practitioner-described healing techniques.</li>
                <li>A way to find techniques that fit your goals, comfort, and time — explained transparently.</li>
                <li>A private place to plan a path and record how sessions actually go for you.</li>
              </ul>
            </div>
            <div>
              <h3 className="font-mono text-xs uppercase tracking-wide text-ember-600">This isn&apos;t</h3>
              <ul className="mt-2 space-y-2 text-ink-500">
                <li>A diagnostic tool — it never infers a health condition from anything you submit.</li>
                <li>A substitute for professional medical or mental health care.</li>
                <li>A claim that any technique here is clinically proven to cure or treat disease.</li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
