import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { isEnabled } from "@/lib/platform/flags";
import { formatINR } from "@/lib/commerce/money";
import { availableSlots } from "@/lib/booking/bookings";
import { Container, Notice } from "@/components/ui/kit";
import { ExpertPortrait } from "@/components/expert-portrait";
import { VerificationBadge } from "@/components/verification-badge";
import { IconArrow, IconVideo, IconCalendar } from "@/components/ui/icons";
import { FollowButton, ShareButton } from "./storefront-actions";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const e = await prisma.expertProfile.findUnique({ where: { slug } });
  return e && e.status === "VERIFIED" ? { title: `${e.displayName} — ${e.profession}`, description: e.headline } : {};
}

const FORMAT: Record<string, string> = { VIDEO: "Video consultation", IN_PERSON: "In person", PHONE: "Phone" };

export default async function ExpertStorefront({ params }: Props) {
  const { slug } = await params;
  const viewer = await getViewer();
  const e = await prisma.expertProfile.findUnique({
    where: { slug },
    include: {
      services: { where: { active: true }, orderBy: { pricePaise: "asc" } },
      credentials: { where: { status: "ACCEPTED" }, orderBy: { issuedYear: "desc" } },
      techniques: { include: { technique: { select: { slug: true, name: true } } } },
      reviews: { where: { status: "PUBLISHED" }, orderBy: { createdAt: "desc" }, take: 12, include: { author: { select: { name: true } } } },
      content: { where: { status: "PUBLISHED" }, orderBy: { publishAt: "desc" }, take: 6 },
      courses: { where: { status: "PUBLISHED" }, take: 4 },
      events: { where: { status: "PUBLISHED", startsAt: { gte: new Date() } }, orderBy: { startsAt: "asc" }, take: 4 },
      _count: { select: { followers: true } },
    },
  });
  const isOwner = viewer && e && e.userId === viewer.id;
  const canPreview = isOwner || viewer?.permissions.has("experts.verify");
  if (!e || (e.status !== "VERIFIED" && !canPreview)) notFound();
  if (e.isDemo && !(await isEnabled("demo_content")) && !canPreview) notFound();

  const following = viewer ? await prisma.follow.findUnique({ where: { followerId_targetType_targetId: { followerId: viewer.id, targetType: "EXPERT", targetId: e.id } } }) : null;
  const preview = e.services[0] ? (await availableSlots(e.services[0].id, 10)).slice(0, 6) : [];
  const rating = e.reviews.length ? e.reviews.reduce((a, r) => a + r.rating, 0) / e.reviews.length : null;
  const fmt = (d: Date) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: e.timezone }).format(d);

  return (
    <div>
      {e.status !== "VERIFIED" && (
        <Container className="pt-6">
          <Notice tone="caution" title="Preview">
            This profile is {e.status.toLowerCase().replace("_", " ")} and not visible to the public.
          </Notice>
        </Container>
      )}
      <section className="border-b hairline">
        <Container className="grid gap-10 pb-12 pt-10 md:grid-cols-[15rem_1fr] md:items-end md:pt-14">
          <ExpertPortrait name={e.displayName} photoUrl={e.photoUrl} className="w-40 md:w-full" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <VerificationBadge status={e.status} isDemo={e.isDemo} kind={e.kind} verifiedAt={e.verifiedAt} />
              <span className="badge">{e.kind === "REGULATED_CLINICAL" ? "Regulated healthcare professional" : "Non-clinical wellbeing professional"}</span>
            </div>
            <h1 className="t-display mt-4">{e.displayName}</h1>
            <p className="mt-2 text-lg text-[var(--atmo-muted)]">{e.profession}</p>
            <p className="t-lede mt-4 max-w-2xl">{e.headline}</p>
            <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-sm">
              <div>
                <dt className="inline text-[var(--atmo-muted)]">Languages · </dt>
                <dd className="inline">{e.languages.join(", ")}</dd>
              </div>
              {e.city && (
                <div>
                  <dt className="inline text-[var(--atmo-muted)]">Based in · </dt>
                  <dd className="inline">{e.city}</dd>
                </div>
              )}
              {e.yearsExperience ? (
                <div>
                  <dt className="inline text-[var(--atmo-muted)]">Experience · </dt>
                  <dd className="inline">{e.yearsExperience} years</dd>
                </div>
              ) : null}
              <div>
                <dt className="inline text-[var(--atmo-muted)]">Followers · </dt>
                <dd className="inline">{e._count.followers}</dd>
              </div>
              {rating && (
                <div>
                  <dt className="inline text-[var(--atmo-muted)]">Verified reviews · </dt>
                  <dd className="inline">
                    ★ {rating.toFixed(1)} ({e.reviews.length})
                  </dd>
                </div>
              )}
            </dl>
            <div className="mt-7 flex flex-wrap gap-2.5">
              {e.services[0] && (
                <Link href={`/experts/${e.slug}/book/${e.services[0].id}`} className="btn btn-primary">
                  Book a consultation
                </Link>
              )}
              <FollowButton expertId={e.id} initial={Boolean(following)} signedIn={Boolean(viewer)} />
              <ShareButton path={`/experts/${e.slug}`} />
              {isOwner && (
                <Link href="/pro/profile" className="btn btn-quiet">
                  Edit profile
                </Link>
              )}
            </div>
          </div>
        </Container>
      </section>

      <Container className="grid gap-14 py-14 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="min-w-0 space-y-14">
          {e.isDemo && <Notice tone="demo" title="Demonstration profile">This profile exists to show how storefronts and booking work. It is not a real practitioner, no credentials were verified, and bookings use test mode — no money moves.</Notice>}
          <section>
            <h2 className="t-heading">About</h2>
            <div className="prose-temple mt-4 whitespace-pre-line">{e.bio}</div>
            {e.specialisations.length > 0 && (
              <ul className="mt-6 flex flex-wrap gap-2">
                {e.specialisations.map((s) => (
                  <li key={s}>
                    <Link href={`/experts?q=${encodeURIComponent(s)}`} className="badge !text-sm capitalize hover:border-[var(--atmo-accent)]">
                      {s}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {e.introVideoUrl && (
            <section>
              <h2 className="t-heading">Introduction</h2>
              <a href={e.introVideoUrl} target="_blank" rel="noopener noreferrer" className="surface mt-4 flex items-center gap-3 p-4 hover:border-[var(--atmo-accent)]">
                <IconVideo /> Watch {e.displayName.split(" ")[0]}&apos;s introduction (opens externally)
              </a>
            </section>
          )}

          <section>
            <h2 className="t-heading">Services</h2>
            {e.services.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--atmo-muted)]">No services are open for booking right now.</p>
            ) : (
              <ul className="mt-4 divide-y hairline border-y hairline">
                {e.services.map((s) => (
                  <li key={s.id} className="grid gap-3 py-5 sm:grid-cols-[1fr_auto] sm:items-center">
                    <div>
                      <p className="font-display text-xl">{s.title}</p>
                      <p className="mt-1 text-sm text-[var(--atmo-muted)]">
                        {FORMAT[s.format]} · {s.durationMin} minutes · {formatINR(s.pricePaise, { free: "Free" })}
                      </p>
                      <p className="mt-2 max-w-xl text-[0.95rem]">{s.description}</p>
                    </div>
                    <Link href={`/experts/${e.slug}/book/${s.id}`} className="btn btn-outline btn-sm justify-self-start">
                      Choose a time
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {(e.content.length > 0 || e.courses.length > 0 || e.events.length > 0) && (
            <section>
              <h2 className="t-heading">Teaching & publishing</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {e.content.map((c) => (
                  <li key={c.id}>
                    <Link href={`/studios/${c.slug}`} className="surface block p-4 hover:border-[var(--atmo-accent)]">
                      <span className="text-xs uppercase tracking-[0.14em] text-[var(--atmo-muted)]">{c.type.toLowerCase().replace("_", " ")}</span>
                      <span className="mt-1 block font-display text-lg">{c.title}</span>
                    </Link>
                  </li>
                ))}
                {e.courses.map((c) => (
                  <li key={c.id}>
                    <Link href={`/academy/${c.slug}`} className="surface block p-4 hover:border-[var(--atmo-accent)]">
                      <span className="text-xs uppercase tracking-[0.14em] text-[var(--atmo-muted)]">course</span>
                      <span className="mt-1 block font-display text-lg">{c.title}</span>
                    </Link>
                  </li>
                ))}
                {e.events.map((ev) => (
                  <li key={ev.id}>
                    <Link href={`/experiences/${ev.slug}`} className="surface block p-4 hover:border-[var(--atmo-accent)]">
                      <span className="text-xs uppercase tracking-[0.14em] text-[var(--atmo-muted)]">{ev.kind.replace("_", " ")} · {fmt(ev.startsAt)}</span>
                      <span className="mt-1 block font-display text-lg">{ev.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2 className="t-heading">Verified reviews</h2>
            <p className="mt-1 text-sm text-[var(--atmo-muted)]">Only people who completed a consultation through Temple of Healing can leave a review.</p>
            {e.reviews.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--atmo-muted)]">No reviews yet.</p>
            ) : (
              <ul className="mt-4 space-y-5">
                {e.reviews.map((r) => (
                  <li key={r.id} className="border-l-2 border-[var(--brass)] pl-4">
                    <p aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</p>
                    {r.body && <p className="mt-1 font-display text-lg">“{r.body}”</p>}
                    <p className="mt-1 text-xs text-[var(--atmo-muted)]">
                      {(r.author.name ?? "A client").split(" ")[0]} · {r.createdAt.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-8 lg:sticky lg:top-24 lg:self-start">
          <section className="surface p-6">
            <h2 className="flex items-center gap-2 font-display text-xl">
              <IconCalendar size={20} /> Next openings
            </h2>
            {preview.length ? (
              <ul className="mt-4 grid grid-cols-2 gap-2">
                {preview.map((s) => (
                  <li key={s.toISOString()}>
                    <Link href={`/experts/${e.slug}/book/${e.services[0].id}?at=${encodeURIComponent(s.toISOString())}`} className="chip w-full justify-center !text-xs">
                      {fmt(s)}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-[var(--atmo-muted)]">No openings in the next ten days.</p>
            )}
            <p className="mt-4 text-xs text-[var(--atmo-muted)]">Times shown in {e.timezone.replace("_", " ")}.</p>
          </section>
          <section>
            <h2 className="label">Qualifications reviewed</h2>
            {e.credentials.length ? (
              <ul className="space-y-3 text-sm">
                {e.credentials.map((c) => (
                  <li key={c.id}>
                    <p className="font-medium">{c.title}</p>
                    <p className="text-[var(--atmo-muted)]">
                      {c.issuer}
                      {c.issuedYear ? ` · ${c.issuedYear}` : ""}
                      {c.registrationNumber ? ` · Reg. ${c.registrationNumber}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[var(--atmo-muted)]">{e.isDemo ? "None — demonstration profile." : "No public credentials listed."}</p>
            )}
          </section>
          {e.techniques.length > 0 && (
            <section>
              <h2 className="label">Practices offered</h2>
              <ul className="space-y-1.5">
                {e.techniques.map((t) => (
                  <li key={t.techniqueId}>
                    <Link href={`/library/${t.technique.slug}`} className="inline-flex items-center gap-1.5 text-sm hover:underline">
                      {t.technique.name} <IconArrow size={13} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p className="text-xs leading-relaxed text-[var(--atmo-muted)]">
            Consultations are between you and the professional. Temple of Healing verifies submitted credentials but does not provide medical care.{" "}
            <Link href={`/commons/report?type=expert&id=${e.id}`} className="underline">
              Report a concern
            </Link>
          </p>
        </aside>
      </Container>
    </div>
  );
}
