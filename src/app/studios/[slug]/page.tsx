import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { hasEntitlement } from "@/lib/commerce/entitlements";
import { renderMarkdown } from "@/lib/markdown";
import { IMPRINT_META, TYPE_LABEL, TOPIC_TO_KINDS } from "@/lib/content/studios";
import { Container, Notice } from "@/components/ui/kit";
import { MediaPlayer } from "@/components/media/media-player";
import { FavoriteButton } from "@/components/favorite-button";
import { Carousel } from "./carousel";
import { ShareToCommons } from "./share-to-commons";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = await prisma.contentItem.findUnique({ where: { slug } });
  return c && c.status === "PUBLISHED" ? { title: c.title, description: c.summary, openGraph: { title: c.title, description: c.summary, type: "article" } } : {};
}

export default async function ContentPage({ params }: Props) {
  const { slug } = await params;
  const viewer = await getViewer();
  const c = await prisma.contentItem.findUnique({
    where: { slug },
    include: { expert: true, author: { select: { name: true } }, techniques: { include: { technique: { select: { slug: true, name: true } } } } },
  });
  const canPreview = viewer && c && (c.authorId === viewer.id || viewer.permissions.has("content.review"));
  if (!c || (c.status !== "PUBLISHED" && !canPreview)) notFound();

  const [entitled, progress, fav] = await Promise.all([
    c.premium ? hasEntitlement(viewer?.id, "premium_content") : Promise.resolve(true),
    viewer ? prisma.playbackProgress.findUnique({ where: { userId_contentId: { userId: viewer.id, contentId: c.id } } }) : null,
    viewer ? prisma.favorite.findUnique({ where: { userId_kind_refId: { userId: viewer.id, kind: "CONTENT", refId: c.id } } }) : null,
  ]);
  if (c.status === "PUBLISHED") await prisma.contentItem.update({ where: { id: c.id }, data: { views: { increment: 1 } } });

  const kinds = Array.from(new Set(c.topics.flatMap((t) => TOPIC_TO_KINDS[t] ?? [])));
  const [related, practices, journeys, experts] = await Promise.all([
    prisma.contentItem.findMany({ where: { status: "PUBLISHED", id: { not: c.id }, topics: { hasSome: c.topics } }, take: 3, orderBy: { publishAt: "desc" } }),
    kinds.length ? prisma.practice.findMany({ where: { published: true, kind: { in: kinds as never[] } }, take: 3 }) : [],
    prisma.journey.findMany({ where: { published: true, OR: c.topics.map((t) => ({ theme: { contains: t } })) }, take: 2 }),
    prisma.expertProfile.findMany({ where: { status: "VERIFIED", isDemo: false, specialisations: { hasSome: c.topics } }, take: 3 }),
  ]);
  const media = c.mediaUrl && ["VIDEO", "SHORT", "LIVE_RECORDING"].includes(c.type) ? "video" : c.mediaUrl ? "audio" : null;

  return (
    <article className="pb-24">
      <Container width="narrow" className="pt-10 md:pt-16">
        {c.status !== "PUBLISHED" && <div className="mb-6"><Notice tone="caution" title="Preview">Status: {c.status.toLowerCase().replace("_", " ")}. Not visible to the public.</Notice></div>}
        <Link href={`/studios?imprint=${c.imprint}`} className="t-eyebrow hover:underline">
          {IMPRINT_META[c.imprint]?.name ?? "Temple Studios"} · {TYPE_LABEL[c.type]}
        </Link>
        <h1 className="t-display mt-4 max-w-3xl">{c.title}</h1>
        <p className="t-lede mt-5 max-w-2xl">{c.summary}</p>
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[var(--atmo-muted)]">
          <span>
            {c.expert ? (
              <Link href={`/experts/${c.expert.slug}`} className="underline">{c.expert.displayName}</Link>
            ) : (
              c.author.name
            )}
          </span>
          {c.publishAt && <span>{c.publishAt.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</span>}
          {c.durationSec ? <span>{Math.round(c.durationSec / 60)} min</span> : null}
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <FavoriteButton kind="CONTENT" refId={c.id} initial={Boolean(fav)} signedIn={Boolean(viewer)} />
          {viewer && c.status === "PUBLISHED" && <ShareToCommons contentId={c.id} />}
          {c.type === "RESOURCE" && <span className="btn btn-quiet no-print">Use your browser&apos;s Print to save this resource</span>}
        </div>
      </Container>

      <Container width="narrow" className="mt-12">
        {!entitled ? (
          <Notice title="Part of Temple Plus">
            This piece is available with Temple Plus. <Link href="/membership" className="underline">See membership</Link>.
          </Notice>
        ) : (
          <>
            {media && c.mediaUrl && (
              <div className="mb-10">
                <MediaPlayer contentId={c.id} title={c.title} src={c.mediaUrl} kind={media} captionsUrl={c.captionsUrl} chapters={(c.chapters as { at: number; title: string }[]) ?? []} transcript={c.transcript} initialPosition={progress?.positionSec ?? 0} initialBookmarks={(progress?.bookmarks as number[]) ?? []} signedIn={Boolean(viewer)} />
              </div>
            )}
            {c.type === "CAROUSEL" && Array.isArray(c.slides) && <Carousel slides={c.slides as { heading: string; text: string }[]} title={c.title} />}
            {c.body && <div className="prose-temple mx-auto" dangerouslySetInnerHTML={{ __html: renderMarkdown(c.body) }} />}
          </>
        )}
        <p className="mt-10 text-xs text-[var(--atmo-muted)]">
          © {c.rightsHolder} · {c.license === "original" ? "Original work" : c.license}. Educational content — not medical advice.
        </p>
      </Container>

      {(practices.length > 0 || c.techniques.length > 0 || journeys.length > 0 || related.length > 0 || experts.length > 0) && (
        <Container width="narrow" className="mt-16 border-t hairline pt-10">
          <h2 className="t-heading">Continue</h2>
          <div className="mt-6 grid gap-8 sm:grid-cols-2">
            {practices.length > 0 && (
              <div>
                <p className="label">Try a practice</p>
                <ul className="space-y-1.5">{practices.map((p) => <li key={p.id}><Link href={`/practice/${p.slug}`} className="underline-offset-4 hover:underline">{p.title} · {Math.round(p.durationSec / 60) || 1} min</Link></li>)}</ul>
              </div>
            )}
            {journeys.length > 0 && (
              <div>
                <p className="label">Journeys</p>
                <ul className="space-y-1.5">{journeys.map((j) => <li key={j.id}><Link href={`/journeys/${j.slug}`} className="hover:underline">{j.title}</Link></li>)}</ul>
              </div>
            )}
            {c.techniques.length > 0 && (
              <div>
                <p className="label">In the library</p>
                <ul className="space-y-1.5">{c.techniques.map((t) => <li key={t.techniqueId}><Link href={`/library/${t.technique.slug}`} className="hover:underline">{t.technique.name}</Link></li>)}</ul>
              </div>
            )}
            {experts.length > 0 && (
              <div>
                <p className="label">Experts</p>
                <ul className="space-y-1.5">{experts.map((e) => <li key={e.id}><Link href={`/experts/${e.slug}`} className="hover:underline">{e.displayName} · {e.profession}</Link></li>)}</ul>
              </div>
            )}
            {related.length > 0 && (
              <div className="sm:col-span-2">
                <p className="label">More from Studios</p>
                <ul className="space-y-1.5">{related.map((r) => <li key={r.id}><Link href={`/studios/${r.slug}`} className="hover:underline">{r.title}</Link></li>)}</ul>
              </div>
            )}
          </div>
        </Container>
      )}
    </article>
  );
}
