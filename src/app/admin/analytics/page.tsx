import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { Stat } from "@/components/ui/kit";
import { AdminTitle } from "../ui";
import { daysAgo } from "@/lib/clock";

export const metadata = { title: "Admin · Analytics" };
export const dynamic = "force-dynamic";

/** Aggregates only, privacy-preserving: no per-person wellbeing data is shown. Cohorts under 5 are suppressed. */
export default async function AdminAnalytics() {
  await requirePagePermission("admin.access");
  const d30 = daysAgo(30);
  const [signups, onboarded, practisers, returners, sessions, completed, helpfulness, journeys, journeysDone, bookings, enrolments, regs, guideUsers, subs, cancelled, utm] = await Promise.all([
    prisma.user.count({ where: { createdAt: { gte: d30 }, isDemoUser: false } }),
    prisma.userProfile.count({ where: { onboardedAt: { gte: d30 } } }),
    prisma.practiceSession.groupBy({ by: ["userId"], where: { startedAt: { gte: d30 } } }),
    prisma.practiceSession.groupBy({ by: ["userId"], where: { startedAt: { gte: d30 } }, having: { userId: { _count: { gt: 1 } } } }),
    prisma.practiceSession.count({ where: { startedAt: { gte: d30 } } }),
    prisma.practiceSession.count({ where: { completedAt: { gte: d30 } } }),
    prisma.practiceSession.groupBy({ by: ["helpfulness"], where: { helpfulness: { not: null }, startedAt: { gte: d30 } }, _count: true }),
    prisma.journeyEnrollment.count({ where: { startedAt: { gte: d30 } } }),
    prisma.journeyEnrollment.count({ where: { completedAt: { gte: d30 } } }),
    prisma.booking.count({ where: { createdAt: { gte: d30 }, status: { in: ["CONFIRMED", "COMPLETED"] } } }),
    prisma.courseEnrollment.count({ where: { enrolledAt: { gte: d30 } } }),
    prisma.eventRegistration.count({ where: { createdAt: { gte: d30 }, status: { in: ["CONFIRMED", "ATTENDED"] } } }),
    prisma.aiConversation.groupBy({ by: ["userId"], where: { updatedAt: { gte: d30 } } }),
    prisma.subscription.count({ where: { status: "ACTIVE", plan: { pricePaise: { gt: 0 } } } }),
    prisma.subscription.count({ where: { cancelAtPeriodEnd: true, updatedAt: { gte: d30 } } }),
    prisma.distributionVariant.groupBy({ by: ["channel"], _count: true }),
  ]);
  const k = (n: number) => (n > 0 && n < 5 ? "<5" : n);
  const totalRated = helpfulness.reduce((a, h) => a + h._count, 0);
  return (
    <div className="space-y-10">
      <AdminTitle eyebrow="Overview" title="Analytics · last 30 days" />
      <p className="max-w-3xl text-sm text-[var(--atmo-muted)]">North star: sessions people voluntarily rated as helpful. We don&apos;t track time-on-site, scroll depth or third-party advertising pixels.</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="New members" value={k(signups)} hint={`${k(onboarded)} completed onboarding`} />
        <Stat label="People who practised" value={k(practisers.length)} hint={`${k(returners.length)} returned more than once`} />
        <Stat label="Sessions" value={sessions} hint={`${completed} completed (${sessions ? Math.round((completed / sessions) * 100) : 0}%)`} />
        <Stat label="Rated helpful (4–5)" value={totalRated ? `${Math.round((helpfulness.filter((h) => (h.helpfulness ?? 0) >= 4).reduce((a, h) => a + h._count, 0) / totalRated) * 100)}%` : "—"} hint={`${totalRated} voluntary ratings`} />
        <Stat label="Journeys begun" value={journeys} hint={`${journeysDone} completed`} />
        <Stat label="Consultations booked" value={bookings} />
        <Stat label="Course enrolments" value={enrolments} hint={`${regs} event registrations`} />
        <Stat label="Temple Guide users" value={k(guideUsers.length)} hint={`${subs} paying members · ${cancelled} cancellations`} />
      </div>
      <section>
        <h2 className="t-heading">Distribution prepared by channel</h2>
        <p className="mt-2 text-sm">{utm.map((u) => `${u.channel}: ${u._count}`).join(" · ") || "None yet."} Attribution of visits arriving via UTM links requires a privacy-respecting analytics provider (not yet connected).</p>
      </section>
    </div>
  );
}
