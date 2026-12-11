import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { formatINR } from "@/lib/commerce/money";
import { Container, Notice } from "@/components/ui/kit";
import { RegisterControls, FeedbackForm } from "./register-controls";
import { nowMs } from "@/lib/clock";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const e = await prisma.event.findUnique({ where: { slug: (await params).slug } });
  return e ? { title: e.title, description: e.summary } : {};
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const viewer = await getViewer();
  const e = await prisma.event.findUnique({ where: { slug }, include: { organizer: true, _count: { select: { registrations: { where: { status: { in: ["CONFIRMED", "PENDING_PAYMENT", "ATTENDED"] } } } } } } });
  const canPreview = viewer && e && (e.organizer?.userId === viewer.id || viewer.permissions.has("events.manage"));
  if (!e || (e.status !== "PUBLISHED" && e.status !== "COMPLETED" && e.status !== "CANCELLED" && !canPreview)) notFound();
  const reg = viewer ? await prisma.eventRegistration.findUnique({ where: { eventId_userId: { eventId: e.id, userId: viewer.id } } }) : null;
  const left = Math.max(0, e.capacity - e._count.registrations);
  const fmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Kolkata" });
  const now = nowMs();
  const roomOpen = reg?.status === "CONFIRMED" && e.onlineRoom && now >= e.startsAt.getTime() - 15 * 60_000 && now <= e.endsAt.getTime() + 15 * 60_000;
  return (
    <Container className="grid gap-12 pb-24 pt-10 md:pt-16 lg:grid-cols-[1.2fr_0.8fr]">
      <div>
        <Link href="/experiences" className="t-eyebrow hover:underline">Temple Experiences · {e.kind.replace("_", " ")}</Link>
        <h1 className="t-display mt-3">{e.title}</h1>
        <p className="t-lede mt-4">{e.summary}</p>
        <p className="mt-4 text-sm text-[var(--atmo-muted)]">Hosted by {e.organizer ? <Link href={`/experts/${e.organizer.slug}`} className="underline">{e.organizer.displayName}</Link> : e.organizerName}</p>
        {e.slug.startsWith("demo-") && <div className="mt-6"><Notice tone="demo">Demonstration event — registrations work, but it will not take place.</Notice></div>}
        {e.status === "CANCELLED" && <div className="mt-6"><Notice tone="danger">This event has been cancelled. Paid registrations have been refunded.</Notice></div>}
        <div className="prose-temple mt-8 whitespace-pre-line">{e.description}</div>
      </div>
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="surface p-6">
          <dl className="space-y-3 text-sm">
            <div><dt className="label">When</dt><dd>{fmt.format(e.startsAt)} (IST)</dd></div>
            <div><dt className="label">Where</dt><dd>{e.format === "ONLINE" ? "Online" : `${e.venue ?? ""}${e.city ? `, ${e.city}` : ""}`}{e.format === "HYBRID" ? " · and online" : ""}</dd></div>
            <div><dt className="label">Price</dt><dd>{formatINR(e.pricePaise, { free: "Free" })}</dd></div>
            <div><dt className="label">Places</dt><dd>{left === 0 ? "Full — join the waitlist" : `${left} of ${e.capacity} left`}</dd></div>
          </dl>
          <div className="mt-6">
            {roomOpen && <a href={`https://meet.jit.si/TempleOfHealing-${e.onlineRoom}`} target="_blank" rel="noopener noreferrer" className="btn btn-primary mb-3 w-full">Join online now</a>}
            {e.status === "PUBLISHED" && e.startsAt.getTime() > now ? (
              viewer ? <RegisterControls eventId={e.id} status={reg?.status ?? null} full={left === 0} paid={e.pricePaise > 0} /> : <Link href={`/sign-in?callbackUrl=/experiences/${e.slug}`} className="btn btn-primary w-full">Sign in to register</Link>
            ) : null}
            {reg && ["CONFIRMED", "ATTENDED"].includes(reg.status) && e.endsAt.getTime() < now && !reg.feedbackRating && <FeedbackForm eventId={e.id} />}
          </div>
          <p className="mt-5 text-xs text-[var(--atmo-muted)]">Cancel more than 24 hours before for a full refund. If the organiser cancels, you&apos;re always refunded.</p>
        </div>
      </aside>
    </Container>
  );
}
