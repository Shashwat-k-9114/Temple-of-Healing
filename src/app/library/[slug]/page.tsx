import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRelatedTechniques, getTechniqueBySlug, listPublishedTechniques } from "@/lib/content/techniques";
import { CATEGORY_LABELS, CENTRAL_DISCLAIMER } from "@content/schema/technique";
import { TAG_LABELS } from "@/lib/content/tags";
import { TechniqueCard } from "@/components/technique-card";
import { SaveTechniqueButton } from "@/components/save-technique-button";
import { FaqAccordion } from "@/components/faq-accordion";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface TechniquePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const techniques = await listPublishedTechniques();
  return techniques.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: TechniquePageProps): Promise<Metadata> {
  const { slug } = await params;
  const technique = await getTechniqueBySlug(slug);
  if (!technique) return {};
  return {
    title: technique.name,
    description: technique.overview.slice(0, 155),
    openGraph: {
      title: technique.name,
      description: technique.overview.slice(0, 155),
      type: "article",
    },
  };
}

const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "symptoms", label: "Symptoms & conditions addressed" },
  { id: "causes", label: "Underlying causes / philosophy" },
  { id: "how-it-works", label: "How it works" },
  { id: "method", label: "Step-by-step method" },
  { id: "effects", label: "Effects & benefits" },
  { id: "expect", label: "What to expect" },
  { id: "precautions", label: "Precautions" },
  { id: "faqs", label: "FAQs" },
] as const;

export default async function TechniquePage({ params }: TechniquePageProps) {
  const { slug } = await params;
  const technique = await getTechniqueBySlug(slug);
  if (!technique) notFound();

  const [related, session] = await Promise.all([getRelatedTechniques(technique), auth()]);

  let savedItem = null;
  if (session) {
    savedItem = await prisma.pathItem.findUnique({
      where: { userId_techniqueId: { userId: session.user.id, techniqueId: technique.id } },
    });
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: technique.name,
    description: technique.overview,
    articleSection: CATEGORY_LABELS[technique.category],
    about: technique.name,
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {/* JSON.stringify doesn't escape "</script>"; a source text containing it
          could otherwise break out of this tag, so escape "<" defensively even
          though this data comes from our own validated content, not user input. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <nav aria-label="Breadcrumb" className="mb-6 font-mono text-xs uppercase tracking-wide text-ink-400">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/library" className="hover:text-ink-700">
              Library
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href={`/library?category=${technique.category}`} className="hover:text-ink-700">
              {CATEGORY_LABELS[technique.category]}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink-700">
            {technique.name}
          </li>
        </ol>
      </nav>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block">
          <nav aria-label="Sections" className="sticky top-24 space-y-1 border-l border-[var(--color-line)] pl-4 text-sm">
            {SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="block py-1 text-ink-500 hover:text-brass-600">
                {s.label}
              </a>
            ))}
          </nav>
        </aside>

        <div className="min-w-0">
          <header>
            <p className="font-mono text-xs uppercase tracking-wide text-brass-600">{CATEGORY_LABELS[technique.category]}</p>
            <h1 className="mt-2 font-display text-4xl text-ink-900">{technique.name}</h1>
            <p className="mt-2 text-sm text-ink-400">Origin: {technique.origin}</p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-parchment-200 px-3 py-1 text-xs font-mono uppercase tracking-wide text-ink-700">
                {technique.touchLevel === "hands-on" ? "Hands-on" : "No touch"}
              </span>
              <span className="rounded-full bg-parchment-200 px-3 py-1 text-xs font-mono uppercase tracking-wide text-ink-700">
                {technique.durationFrequency}
              </span>
              {technique.tags.map((tag) => (
                <span key={tag} className="rounded-full bg-teal-500/10 px-3 py-1 text-xs text-teal-600">
                  {TAG_LABELS[tag] ?? tag}
                </span>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <SaveTechniqueButton techniqueId={technique.id} isSignedIn={Boolean(session)} initialStatus={savedItem?.status ?? null} />
              <Link
                href={`/journal/new?technique=${technique.slug}`}
                className="rounded-md border border-ink-500/30 px-4 py-2 text-sm font-medium text-ink-700 hover:border-ink-500"
              >
                Log an experience
              </Link>
            </div>
          </header>

          <div className="mt-8 rounded-lg border border-ember-500/30 bg-ember-500/5 p-5">
            <h2 className="font-mono text-xs uppercase tracking-wide text-ember-600">Precautions — read before proceeding</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-ink-700">
              {technique.precautions.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </div>

          <article className="prose-technique mt-10 space-y-10">
            <section id="overview">
              <h2 className="font-display text-2xl text-ink-900">Overview</h2>
              <p className="mt-3 leading-relaxed text-ink-700">{technique.overview}</p>
            </section>

            <section id="symptoms">
              <h2 className="font-display text-2xl text-ink-900">Symptoms &amp; conditions addressed</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-ink-700">
                {technique.symptoms.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </section>

            <section id="causes">
              <h2 className="font-display text-2xl text-ink-900">Underlying causes / philosophy</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-ink-700">
                {technique.causes.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </section>

            <section id="how-it-works">
              <h2 className="font-display text-2xl text-ink-900">How it works</h2>
              <p className="mt-3 leading-relaxed text-ink-700">{technique.howItWorks}</p>
            </section>

            <section id="method">
              <h2 className="font-display text-2xl text-ink-900">Step-by-step method / session process</h2>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-ink-700">
                {technique.methodSteps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </section>

            <section id="effects">
              <h2 className="font-display text-2xl text-ink-900">Effects &amp; benefits</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-ink-700">
                {technique.effects.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
              <p className="mt-3 text-sm italic text-ink-400">{CENTRAL_DISCLAIMER}</p>
            </section>

            <section id="expect">
              <h2 className="font-display text-2xl text-ink-900">What to expect (session experience)</h2>
              <p className="mt-3 leading-relaxed text-ink-700">{technique.whatToExpect}</p>
              <p className="mt-2 text-sm text-ink-400">Typical duration / frequency: {technique.durationFrequency}</p>
            </section>

            <section id="precautions">
              <h2 className="font-display text-2xl text-ink-900">Precautions &amp; who should be cautious</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-ink-700">
                {technique.precautions.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </section>

            <section id="faqs">
              <h2 className="font-display text-2xl text-ink-900">Frequently asked questions</h2>
              <FaqAccordion faqs={technique.faqs} />
            </section>
          </article>

          {related.length > 0 && (
            <section className="mt-14">
              <h2 className="font-display text-2xl text-ink-900">Related techniques</h2>
              <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-3">
                {related.map((t) => (
                  <TechniqueCard key={t.id} technique={t} />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
