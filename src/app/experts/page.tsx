import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isEnabled } from "@/lib/platform/flags";
import { formatINR } from "@/lib/commerce/money";
import { Container, EmptyState, PageHeader } from "@/components/ui/kit";
import { ExpertPortrait } from "@/components/expert-portrait";
import { VerificationBadge } from "@/components/verification-badge";

export const metadata: Metadata = { title: "The Council — experts", description: "Verified psychologists, physicians, yoga and meditation teachers, and traditional practitioners." };
export const dynamic = "force-dynamic";

interface SP {
  q?: string;
  kind?: string;
  language?: string;
  format?: string;
  max?: string;
  sort?: string;
}

export default async function ExpertsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const demoOn = await isEnabled("demo_content");
  const maxPaise = sp.max ? Number(sp.max) * 100 : undefined;
  const where: Prisma.ExpertProfileWhereInput = {
    status: "VERIFIED",
    ...(demoOn ? {} : { isDemo: false }),
    ...(sp.kind === "REGULATED_CLINICAL" || sp.kind === "WELLBEING" ? { kind: sp.kind } : {}),
    ...(sp.language ? { languages: { has: sp.language } } : {}),
    ...(sp.q
      ? {
          OR: [
            { displayName: { contains: sp.q, mode: "insensitive" } },
            { profession: { contains: sp.q, mode: "insensitive" } },
            { headline: { contains: sp.q, mode: "insensitive" } },
            { specialisations: { has: sp.q.toLowerCase() } },
          ],
        }
      : {}),
    ...(sp.format || maxPaise
      ? { services: { some: { active: true, ...(sp.format ? { format: sp.format as never } : {}), ...(maxPaise ? { pricePaise: { lte: maxPaise } } : {}) } } }
      : {}),
  };
  const [experts, languages] = await Promise.all([
    prisma.expertProfile.findMany({
      where,
      include: {
        services: { where: { active: true }, orderBy: { pricePaise: "asc" } },
        reviews: { where: { status: "PUBLISHED" }, select: { rating: true } },
        _count: { select: { followers: true, availability: true } },
      },
      orderBy: sp.sort === "newest" ? { verifiedAt: "desc" } : [{ isDemo: "asc" }, { displayName: "asc" }],
      take: 60,
    }),
    prisma.expertProfile.findMany({ where: { status: "VERIFIED" }, select: { languages: true } }),
  ]);
  const langOptions = Array.from(new Set(languages.flatMap((l) => l.languages))).sort();
  const sorted = sp.sort === "price" ? [...experts].sort((a, b) => (a.services[0]?.pricePaise ?? 1e12) - (b.services[0]?.pricePaise ?? 1e12)) : experts;

  return (
    <Container className="pb-24 pt-10 md:pt-16">
      <PageHeader eyebrow="Temple Council" title="People who can help." lede="Every profile is reviewed against submitted credentials before it appears. Regulated clinicians are clearly marked — and verification can never be bought.">
        <Link href="/pro/apply" className="btn btn-outline btn-sm">
          Join as a professional
        </Link>
      </PageHeader>

      <form action="/experts" className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_0.8fr_auto]">
        <div>
          <label htmlFor="q" className="label">
            Speciality or name
          </label>
          <input id="q" name="q" defaultValue={sp.q ?? ""} className="field" placeholder="anxiety, yoga, sleep…" />
        </div>
        <div>
          <label htmlFor="kind" className="label">
            Type
          </label>
          <select id="kind" name="kind" defaultValue={sp.kind ?? ""} className="field">
            <option value="">All professionals</option>
            <option value="REGULATED_CLINICAL">Regulated clinicians</option>
            <option value="WELLBEING">Wellbeing professionals</option>
          </select>
        </div>
        <div>
          <label htmlFor="language" className="label">
            Language
          </label>
          <select id="language" name="language" defaultValue={sp.language ?? ""} className="field">
            <option value="">Any</option>
            {langOptions.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="format" className="label">
            Consultation
          </label>
          <select id="format" name="format" defaultValue={sp.format ?? ""} className="field">
            <option value="">Any</option>
            <option value="VIDEO">Video</option>
            <option value="IN_PERSON">In person</option>
            <option value="PHONE">Phone</option>
          </select>
        </div>
        <div>
          <label htmlFor="max" className="label">
            Max price (₹)
          </label>
          <input id="max" name="max" type="number" min={0} step={100} defaultValue={sp.max ?? ""} className="field" />
        </div>
        <div className="flex items-end gap-2">
          <select name="sort" defaultValue={sp.sort ?? ""} className="field" aria-label="Sort">
            <option value="">A–Z</option>
            <option value="price">Lowest price</option>
            <option value="newest">Newest</option>
          </select>
          <button type="submit" className="btn btn-primary">
            Find
          </button>
        </div>
      </form>

      {sorted.length === 0 ? (
        <div className="mt-12">
          <EmptyState title="No verified experts match yet." body="The Council is growing. Try broadening your filters — or, if you're a professional, apply to join." action={<Link href="/experts" className="btn btn-outline">Clear filters</Link>} />
        </div>
      ) : (
        <ul className="mt-12 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((e) => {
            const rating = e.reviews.length ? e.reviews.reduce((a, r) => a + r.rating, 0) / e.reviews.length : null;
            const from = e.services[0];
            return (
              <li key={e.id}>
                <Link href={`/experts/${e.slug}`} className="group grid grid-cols-[6.5rem_1fr] gap-5">
                  <ExpertPortrait name={e.displayName} photoUrl={e.photoUrl} className="w-full" />
                  <div className="min-w-0">
                    <VerificationBadge status={e.status} isDemo={e.isDemo} kind={e.kind} verifiedAt={e.verifiedAt} />
                    <h2 className="mt-2 font-display text-xl leading-tight group-hover:underline group-hover:decoration-[var(--brass)] group-hover:underline-offset-4">{e.displayName}</h2>
                    <p className="text-sm text-[var(--atmo-muted)]">{e.profession}</p>
                    <p className="mt-2 line-clamp-2 text-sm">{e.headline}</p>
                    <p className="mt-2 text-xs text-[var(--atmo-muted)]">
                      {e.languages.join(" · ")}
                      {from ? ` · from ${formatINR(from.pricePaise, { free: "free" })}` : ""}
                      {rating ? ` · ★ ${rating.toFixed(1)} (${e.reviews.length})` : ""}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Container>
  );
}
