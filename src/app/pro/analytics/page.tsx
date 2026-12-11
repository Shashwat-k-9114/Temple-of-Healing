import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { hasEntitlement } from "@/lib/commerce/entitlements";
import { Stat } from "@/components/ui/kit";
import { requireExpert } from "../lib";
import { daysAgo } from "@/lib/clock";

export const metadata: Metadata = { title: "Analytics" };

/** Aggregates only. Never individual clients' private data. */
export default async function AnalyticsPage() {
  const { viewer, expert } = await requireExpert();
  const allowed = expert.isDemo || (await hasEntitlement(viewer.id, "pro_analytics"));
  const since = daysAgo(90);
  const [bookings, followers, content, reviews, enrolments, registrations] = await Promise.all([
    prisma.booking.findMany({ where: { expertId: expert.id, createdAt: { gte: since }, status: { notIn: ["EXPIRED"] } }, select: { status: true, createdAt: true, serviceId: true } }),
    prisma.follow.count({ where: { expertId: expert.id } }),
    prisma.contentItem.findMany({ where: { expertId: expert.id, status: "PUBLISHED" }, select: { title: true, views: true }, orderBy: { views: "desc" }, take: 5 }),
    prisma.review.aggregate({ where: { expertId: expert.id }, _avg: { rating: true }, _count: true }),
    prisma.courseEnrollment.count({ where: { course: { instructorId: expert.id } } }),
    prisma.eventRegistration.count({ where: { event: { organizerId: expert.id }, status: { in: ["CONFIRMED", "ATTENDED"] } } }),
  ]);
  const confirmed = bookings.filter((b) => ["CONFIRMED", "COMPLETED"].includes(b.status)).length;
  const cancelled = bookings.filter((b) => ["CANCELLED", "REFUNDED"].includes(b.status)).length;
  const noShow = bookings.filter((b) => b.status === "NO_SHOW").length;
  const weeks = Array.from({ length: 13 }, (_, i) => {
    const start = new Date(since.getTime() + i * 7 * 86_400_000);
    const end = new Date(start.getTime() + 7 * 86_400_000);
    return bookings.filter((b) => b.createdAt >= start && b.createdAt < end && ["CONFIRMED", "COMPLETED"].includes(b.status)).length;
  });
  const max = Math.max(1, ...weeks);
  if (!allowed) {
    return (
      <div>
        <p className="t-eyebrow">Analytics</p>
        <h1 className="t-title mt-2">Analytics are part of Professional and Studio.</h1>
        <p className="mt-3 text-[var(--atmo-muted)]">You can always see your appointments and earnings.</p>
        <Link href="/pro/plan" className="btn btn-primary mt-6">See plans</Link>
      </div>
    );
  }
  return (
    <div>
      <p className="t-eyebrow">Analytics · last 90 days</p>
      <h1 className="t-title mt-2">How your practice is growing</h1>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Bookings" value={confirmed} hint={`${cancelled} cancelled · ${noShow} missed`} />
        <Stat label="Followers" value={followers} />
        <Stat label="Course enrolments" value={enrolments} />
        <Stat label="Event registrations" value={registrations} />
      </div>
      <section className="mt-12">
        <h2 className="t-heading">Bookings by week</h2>
        <svg viewBox="0 0 260 80" className="mt-4 h-40 w-full" role="img" aria-label={`Weekly bookings: ${weeks.join(", ")}`}>
          {weeks.map((w, i) => (<rect key={i} x={i * 20 + 2} y={76 - (w / max) * 70} width="14" height={(w / max) * 70 + 0.5} rx="2" fill="var(--forest)" opacity={0.35 + (w / max) * 0.65} />))}
          <line x1="0" x2="260" y1="76.5" y2="76.5" stroke="var(--line-strong)" />
        </svg>
      </section>
      <section className="mt-10 grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="t-heading">Top content</h2>
          {content.length ? <ul className="mt-3 space-y-2 text-sm">{content.map((c) => <li key={c.title} className="flex justify-between border-b hairline pb-2"><span>{c.title}</span><span>{c.views} views</span></li>)}</ul> : <p className="mt-3 text-sm text-[var(--atmo-muted)]">No published content yet.</p>}
        </div>
        <div>
          <h2 className="t-heading">Reviews</h2>
          <p className="mt-3 text-sm">{reviews._count ? `★ ${reviews._avg.rating?.toFixed(2)} average from ${reviews._count} verified reviews.` : "No reviews yet."}</p>
        </div>
      </section>
    </div>
  );
}
