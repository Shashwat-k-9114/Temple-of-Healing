import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRelatedTechniques, getTechniqueBySlug, listPublishedTechniques } from "@/lib/content/techniques";
import { CATEGORY_LABELS, CENTRAL_DISCLAIMER } from "@content/schema/technique";
import { TAG_LABELS } from "@/lib/content/tags";
import { SaveTechniqueButton } from "@/components/save-technique-button";
import { FaqAccordion } from "@/components/faq-accordion";
import { FavoriteButton } from "@/components/favorite-button";
import { getViewer } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { isEnabled } from "@/lib/platform/flags";
import { Container, EVIDENCE_META, EvidenceBadge, Notice } from "@/components/ui/kit";
import { IconArrow, IconShield } from "@/components/ui/icons";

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
  return { title: technique.name, description: technique.overview.slice(0, 155), openGraph: { title: technique.name, description: technique.overview.slice(0, 155), type: "article" } };
}

const SECTIONS = [
  { id: "evidence", label: "Evidence" },
  { id: "safety", label: "Safety & contraindications" },
  { id: "origins", label: "Origins & culture" },
  { id: "philosophy", label: "Philosophy" },
  { id: "method", label: "Description & method" },
  { id: "purposes", label: "Traditional purposes" },
  { id: "session", label: "What happens in a session" },
  { id: "practical", label: "Practicalities" },
  { id: "claims", label: "Traditional claims" },
  { id: "faqs", label: "Questions" },
  { id: "related", label: "Related" },
  { id: "references", label: "References & review" },
] as const;

const TAG_TO_KIND: Record<string, string[]> = {
  "stress-relief": ["BREATHING", "RELAXATION", "GROUNDING"],
  "emotional-release": ["REFLECTION", "MEDITATION"],
  "spiritual-growth": ["MEDITATION", "SILENT"],
  "self-discovery": ["REFLECTION", "MINDFULNESS"],
  "energy-vitality": ["MOVEMENT", "BREATHING"],
  "posture-movement": ["MOVEMENT"],
  "pain-relief": ["RELAXATION"],
};

const QUALIFICATIONS: Record<string, string> = {
  PHYSICAL:
    "Look for practitioners registered with the relevant statutory council where one exists (for example, AYUSH systems such as Ayurveda, Unani, Siddha and Homoeopathy are regulated in India by national commissions), and for licensed clinicians for manual therapies. Ask about training, registration and experience before any treatment.",
  MENTAL:
    "For practices addressing the mind, a teacher's training lineage and experience matter. For therapeutic hypnosis or anything addressing mental-health conditions, look for a qualified mental-health professional (for example, an RCI-registered clinical psychologist or a psychiatrist).",
  EMOTIONAL_SPIRITUAL:
    "Most spiritual and energy-based practices have no statutory registration. Treat certificates with care, ask how the practitioner was trained, and be wary of anyone who promises cures, asks you to stop medical treatment, or asks for escalating payments.",
};

function List({ items, ordered = false }: { items: string[]; ordered?: boolean }) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className={`mt-4 space-y-2 pl-5 text-[1.02rem] leading-relaxed ${ordered ? "list-decimal" : "list-disc"} marker:text-[var(--brass-text)]`}>
      {items.map((s, i) => (
        <li key={i}>{s}</li>
      ))}
    </Tag>
  );
}

function Block({ id, title, eyebrow, children }: { id: string; title: string; eyebrow?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t hairline pt-10">
      {eyebrow && <p className="t-eyebrow">{eyebrow}</p>}
      <h2 className="t-heading mt-1">{title}</h2>
      {children}
    </section>
  );
}

export default async function TechniquePage({ params }: TechniquePageProps) {
  const { slug } = await params;
  const technique = await getTechniqueBySlug(slug);
  if (!technique) notFound();

  const [related, viewer, row, demoOn] = await Promise.all([getRelatedTechniques(technique), getViewer(), prisma.technique.findUnique({
    where: { slug },
    include: {
      references: { orderBy: { createdAt: "asc" } },
      reviews: { orderBy: { createdAt: "desc" }, take: 10 },
      contentLinks: { include: { content: { select: { slug: true, title: true, type: true, status: true } } } },
      courses: { where: { status: "PUBLISHED" }, select: { slug: true, title: true } },
      experts: { include: { expert: { select: { slug: true, displayName: true, profession: true, status: true, isDemo: true } } } },
    },
  }), isEnabled("demo_content")]);
  if (!row) notFound();

  const kinds = Array.from(new Set(technique.tags.flatMap((t) => TAG_TO_KIND[t] ?? [])));
  const [practices, savedItem, favorite, keywordExperts] = await Promise.all([
    prisma.practice.findMany({ where: { published: true, OR: [{ techniqueId: row.id }, ...(kinds.length ? [{ kind: { in: kinds as never[] } }] : [])] }, take: 3, include: { room: true } }),
    viewer ? prisma.pathItem.findUnique({ where: { userId_techniqueId: { userId: viewer.id, techniqueId: technique.id } } }) : null,
    viewer ? prisma.favorite.findUnique({ where: { userId_kind_refId: { userId: viewer.id, kind: "TECHNIQUE", refId: technique.id } } }) : null,
    prisma.expertProfile.findMany({
      where: {
        status: "VERIFIED",
        ...(demoOn ? {} : { isDemo: false }),
        specialisations: { hasSome: technique.name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3) },
      },
      take: 3,
      select: { slug: true, displayName: true, profession: true, isDemo: true },
    }),
  ]);
  const linkedExperts = row.experts.filter((e) => e.expert.status === "VERIFIED" && (demoOn || !e.expert.isDemo)).map((e) => e.expert);
  const experts = [...linkedExperts, ...keywordExperts.filter((k) => !linkedExperts.some((l) => l.slug === k.slug))].slice(0, 3);
  const content = row.contentLinks.filter((c) => c.content.status === "PUBLISHED").map((c) => c.content);
  const meta = EVIDENCE_META[row.evidenceLevel];
  const proposed = row.reviews.some((r) => r.action === "evidence_classification_proposed") && !row.lastReviewedAt;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: technique.name,
    description: technique.overview,
    articleSection: CATEGORY_LABELS[technique.category],
    about: technique.name,
  };

  return (
    <Container className="pb-24 pt-8 md:pt-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <nav aria-label="Breadcrumb" className="text-sm text-[var(--atmo-muted)]">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/library" className="hover:text-[var(--atmo-ink)]">
              Wisdom
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href={`/library?category=${technique.category}`} className="hover:text-[var(--atmo-ink)]">
              {CATEGORY_LABELS[technique.category]}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-[var(--atmo-ink)]">
            {technique.name}
          </li>
        </ol>
      </nav>

      <header className="mt-8 max-w-4xl">
        <p className="t-eyebrow">{CATEGORY_LABELS[technique.category]}</p>
        <h1 className="t-display mt-3">{technique.name}</h1>
        <p className="mt-3 text-[var(--atmo-muted)]">Origin: {technique.origin}</p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <EvidenceBadge level={row.evidenceLevel} supervision={row.supervisionRequired} />
          <span className="badge">{technique.touchLevel === "hands-on" ? "Hands-on" : "No touch"}</span>
          {technique.tags
            .filter((t) => t !== "sensory-touch")
            .map((tag) => (
              <Link key={tag} href={`/library?goal=${tag}`} className="badge hover:border-[var(--atmo-accent)]">
                {TAG_LABELS[tag] ?? tag}
              </Link>
            ))}
        </div>
        <div className="mt-7 flex flex-wrap gap-2.5">
          <SaveTechniqueButton techniqueId={technique.id} isSignedIn={Boolean(viewer)} initialStatus={savedItem?.status ?? null} />
          <FavoriteButton kind="TECHNIQUE" refId={technique.id} initial={Boolean(favorite)} signedIn={Boolean(viewer)} />
          <Link href={`/journal/new?technique=${technique.slug}`} className="btn btn-outline">
            Log an experience
          </Link>
          <Link href={`/guide?q=${encodeURIComponent(`Tell me about ${technique.name} — what is traditional and what is known scientifically?`)}`} className="btn btn-quiet">
            Ask Temple Guide
          </Link>
        </div>
      </header>

      <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-[13rem_1fr]">
        <aside className="hidden lg:block">
          <nav aria-label="Sections" className="sticky top-24 space-y-0.5 border-l hairline pl-4 text-sm">
            {SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="block py-1.5 text-[var(--atmo-muted)] hover:text-[var(--atmo-ink)]">
                {s.label}
              </a>
            ))}
          </nav>
        </aside>

        <div className="min-w-0 max-w-3xl space-y-12">
          <section id="evidence" className="scroll-mt-24 rounded-[var(--radius-lg)] border p-6 md:p-8" style={{ borderColor: `color-mix(in oklab, ${meta.tone} 35%, transparent)`, background: `color-mix(in oklab, ${meta.tone} 5%, transparent)` }}>
            <p className="t-eyebrow" style={{ color: meta.tone }}>
              Scientific evidence
            </p>
            <h2 className="t-heading mt-1">{meta.label}</h2>
            <p className="mt-3 text-[0.95rem] text-[var(--atmo-muted)]">{meta.description}</p>
            {row.evidenceSummary && <p className="mt-5 text-[1.02rem] leading-relaxed">{row.evidenceSummary}</p>}
            {row.evidenceLimitations && (
              <p className="mt-4 text-[0.95rem] leading-relaxed">
                <span className="font-semibold">Limitations of the research: </span>
                {row.evidenceLimitations}
              </p>
            )}
            {!row.evidenceSummary && (
              <p className="mt-5 text-[0.95rem] leading-relaxed">
                This entry has not yet been reviewed against the research literature. Until it is, we describe it as its tradition and practitioners do — and make no claim that it is clinically effective.
              </p>
            )}
            <p className="mt-5 text-xs text-[var(--atmo-muted)]">
              {proposed
                ? "Classification proposed by Temple editorial from the references below; awaiting verification by an independent reviewer."
                : row.lastReviewedAt
                  ? `Last reviewed ${row.lastReviewedAt.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}.`
                  : "Default classification — not yet reviewed."}{" "}
              <a href="#references" className="underline underline-offset-2">
                References and history
              </a>
            </p>
          </section>

          <section id="safety" className="scroll-mt-24">
            <Notice tone="caution" headingLevel={2} title="Safety and contraindications — read before proceeding">
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                {technique.precautions.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
              {row.supervisionRequired && (
                <p className="mt-3 flex items-start gap-2 font-medium">
                  <IconShield size={18} className="mt-0.5 shrink-0" /> Undertake this only with a qualified, appropriately registered practitioner.
                </p>
              )}
              <p className="mt-3">Never stop or replace prescribed medical treatment without speaking to your doctor.</p>
            </Notice>
          </section>

          <Block id="origins" title="Historical origins & cultural significance">
            <p className="mt-4 text-[1.02rem] leading-relaxed">{technique.origin}.</p>
            {row.culturalContext ? (
              <p className="mt-3 text-[1.02rem] leading-relaxed">{row.culturalContext}</p>
            ) : (
              <p className="mt-3 text-sm text-[var(--atmo-muted)]">A fuller cultural history for this entry is being prepared by our editors.</p>
            )}
          </Block>

          <Block id="philosophy" title="Philosophical foundations" eyebrow="The tradition's view">
            <List items={technique.causes} />
          </Block>

          <Block id="method" title="Description & methodology">
            <p className="mt-4 text-[1.02rem] leading-relaxed">{technique.overview}</p>
            <h3 className="mt-7 font-display text-lg">How the tradition describes it working</h3>
            <p className="mt-2 text-[1.02rem] leading-relaxed">{technique.howItWorks}</p>
            <h3 className="mt-7 font-display text-lg">Step by step</h3>
            <List items={technique.methodSteps} ordered />
          </Block>

          <Block id="purposes" title="Traditional purposes" eyebrow="As described by practitioners — not established medical indications">
            <List items={technique.symptoms} />
          </Block>

          <Block id="session" title="What happens during a session">
            <p className="mt-4 text-[1.02rem] leading-relaxed">{technique.whatToExpect}</p>
          </Block>

          <Block id="practical" title="Practicalities">
            <dl className="mt-4 grid gap-5 sm:grid-cols-2">
              <div>
                <dt className="label">Typical duration & frequency</dt>
                <dd className="text-[0.98rem]">{technique.durationFrequency}</dd>
              </div>
              <div>
                <dt className="label">Contact</dt>
                <dd className="text-[0.98rem]">{technique.touchLevel === "hands-on" ? "Involves physical touch" : "No physical touch"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="label">Appropriate practitioner qualifications</dt>
                <dd className="text-[0.98rem] leading-relaxed">{row.practitionerQualifications ?? QUALIFICATIONS[row.category]}</dd>
              </div>
            </dl>
          </Block>

          <Block id="claims" title="Traditional and spiritual claims" eyebrow="Practitioner-reported effects">
            <List items={technique.effects} />
            <p className="mt-4 text-sm italic text-[var(--atmo-muted)]">{CENTRAL_DISCLAIMER}</p>
          </Block>

          <Block id="faqs" title="Questions people ask">
            <div className="mt-4">
              <FaqAccordion faqs={technique.faqs} />
            </div>
          </Block>

          <Block id="related" title="Continue exploring">
            <div className="mt-6 grid gap-8 md:grid-cols-2">
              {practices.length > 0 && (
                <div>
                  <p className="label">Related practices</p>
                  <ul className="space-y-2">
                    {practices.map((p) => (
                      <li key={p.id}>
                        <Link href={`/practice/${p.slug}`} className="group flex items-center justify-between gap-3 border-b hairline py-2">
                          <span>
                            {p.title} <span className="text-sm text-[var(--atmo-muted)]">· {Math.round(p.durationSec / 60) || 1} min</span>
                          </span>
                          <IconArrow size={16} className="text-[var(--atmo-muted)]" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <p className="label">Related experts</p>
                {experts.length ? (
                  <ul className="space-y-2">
                    {experts.map((e) => (
                      <li key={e.slug}>
                        <Link href={`/experts/${e.slug}`} className="flex items-center justify-between gap-3 border-b hairline py-2">
                          <span>
                            {e.displayName} <span className="text-sm text-[var(--atmo-muted)]">· {e.profession}</span>
                            {e.isDemo && <span className="ml-2 text-xs text-[var(--brass-text)]">demo</span>}
                          </span>
                          <IconArrow size={16} className="text-[var(--atmo-muted)]" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-[var(--atmo-muted)]">
                    No verified experts list this practice yet.{" "}
                    <Link href="/experts" className="underline">
                      Browse the Council
                    </Link>
                    .
                  </p>
                )}
              </div>
              {content.length > 0 && (
                <div>
                  <p className="label">From Temple Studios</p>
                  <ul className="space-y-2">
                    {content.map((c) => (
                      <li key={c.slug}>
                        <Link href={`/studios/${c.slug}`} className="block border-b hairline py-2">
                          {c.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {row.courses.length > 0 && (
                <div>
                  <p className="label">Courses</p>
                  <ul className="space-y-2">
                    {row.courses.map((c) => (
                      <li key={c.slug}>
                        <Link href={`/academy/${c.slug}`} className="block border-b hairline py-2">
                          {c.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            {related.length > 0 && (
              <div className="mt-10">
                <p className="label">Related traditions</p>
                <ul className="grid gap-3 sm:grid-cols-3">
                  {related.map((t) => (
                    <li key={t.id}>
                      <Link href={`/library/${t.slug}`} className="surface block h-full p-4 hover:border-[var(--atmo-accent)]">
                        <span className="block font-display text-lg leading-snug">{t.name}</span>
                        <span className="mt-2 block">
                          <EvidenceBadge level={t.evidenceLevel ?? "TRADITIONAL"} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Block>

          <Block id="references" title="References & editorial history">
            {row.references.length > 0 ? (
              <ol className="mt-4 list-decimal space-y-3 pl-5 text-[0.95rem] leading-relaxed">
                {row.references.map((r) => (
                  <li key={r.id}>
                    {r.url ? (
                      <a href={r.url} className="underline" rel="noopener noreferrer" target="_blank">
                        {r.citation}
                      </a>
                    ) : (
                      r.citation
                    )}
                    <span className="ml-2 text-xs text-[var(--atmo-muted)]">{r.verifiedAt ? "verified by reviewer" : "pending reviewer verification"}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-sm text-[var(--atmo-muted)]">No research references have been added to this entry yet. We do not add references we have not checked.</p>
            )}
            <p className="mt-6 text-sm text-[var(--atmo-muted)] [overflow-wrap:anywhere]">
              Source: <em>{row.sourceDocument}</em> (version {row.sourceVersion}, paragraphs {row.sourceParagraphFrom}–{row.sourceParagraphTo}).
            </p>
            {row.reviews.length > 0 && (
              <ul className="mt-5 space-y-2 border-l hairline pl-4 text-sm">
                {row.reviews.map((r) => (
                  <li key={r.id}>
                    <span className="tabular-nums text-[var(--atmo-muted)]">{r.createdAt.toLocaleDateString("en-IN")}</span> — {r.action.replace(/_/g, " ")}
                    {r.fromValue && r.toValue && r.fromValue !== r.toValue ? ` (${r.fromValue.toLowerCase()} → ${r.toValue.toLowerCase()})` : ""}
                    {r.notes ? <span className="block text-[var(--atmo-muted)]">{r.notes}</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </Block>
        </div>
      </div>
    </Container>
  );
}
