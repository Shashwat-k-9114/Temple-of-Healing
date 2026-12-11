import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ledgerBalance } from "@/lib/commerce/payments";
import { formatINR } from "@/lib/commerce/money";
import { Notice, Stat } from "@/components/ui/kit";
import { requireExpert } from "./lib";

export const metadata: Metadata = { title: "Professional dashboard" };
export const dynamic = "force-dynamic";

const STATUS_COPY: Record<string, { tone: "info" | "caution" | "demo" | "danger"; text: string }> = {
  DRAFT: { tone: "caution", text: "Your profile is a draft. Add your credentials and submit it for verification to go live." },
  SUBMITTED: { tone: "info", text: "Submitted — our verification team will review your credentials. We'll notify you of the outcome." },
  UNDER_REVIEW: { tone: "info", text: "Under review. A verifier may contact you if anything needs clarifying." },
  VERIFIED: { tone: "info", text: "Verified — your storefront is live." },
  REJECTED: { tone: "danger", text: "Not approved yet. See the reviewer's note on your profile page; you can update and resubmit." },
  SUSPENDED: { tone: "danger", text: "Suspended. Your storefront is hidden and bookings are paused. Contact support." },
};

export default async function ProOverview() {
  const { expert } = await requireExpert();
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const [upcoming, monthCount, followers, payable, monthRevenue, reviews] = await Promise.all([
    prisma.booking.findMany({ where: { expertId: expert.id, status: "CONFIRMED", startsAt: { gte: now } }, orderBy: { startsAt: "asc" }, take: 5, include: { service: true, client: { select: { name: true } } } }),
    prisma.booking.count({ where: { expertId: expert.id, status: { in: ["CONFIRMED", "COMPLETED"] }, createdAt: { gte: monthStart } } }),
    prisma.follow.count({ where: { expertId: expert.id } }),
    ledgerBalance(`expert_payable:${expert.id}`),
    prisma.ledgerEntry.aggregate({ where: { account: `expert_payable:${expert.id}`, createdAt: { gte: monthStart } }, _sum: { amountPaise: true } }),
    prisma.review.aggregate({ where: { expertId: expert.id, status: "PUBLISHED" }, _avg: { rating: true }, _count: true }),
  ]);
  const s = STATUS_COPY[expert.status];
  return (
    <div>
      <p className="t-eyebrow">Overview</p>
      <h1 className="t-title mt-2">{expert.displayName}</h1>
      <div className="mt-5">
        <Notice tone={expert.isDemo ? "demo" : s.tone} title={expert.isDemo ? "Demonstration profile" : undefined}>
          {expert.isDemo ? "This is a demonstration account; figures reflect test-mode activity only." : s.text}{" "}
          {expert.status === "VERIFIED" && (
            <Link href={`/experts/${expert.slug}`} className="underline">
              View storefront
            </Link>
          )}
          {["DRAFT", "REJECTED"].includes(expert.status) && (
            <Link href="/pro/profile" className="underline">
              Complete your profile
            </Link>
          )}
        </Notice>
      </div>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Bookings this month" value={monthCount} />
        <Stat label="Earned this month" value={formatINR(-(monthRevenue._sum.amountPaise ?? 0))} hint="After platform fees, before payouts" />
        <Stat label="Balance owed to you" value={formatINR(-payable)} hint="Paid out in settlement cycles" />
        <Stat label="Followers" value={followers} hint={reviews._count ? `★ ${reviews._avg.rating?.toFixed(1)} from ${reviews._count} verified reviews` : "No reviews yet"} />
      </div>
      <section className="mt-12">
        <div className="flex items-end justify-between">
          <h2 className="t-heading">Next appointments</h2>
          <Link href="/pro/bookings" className="text-sm underline">
            All appointments
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--atmo-muted)]">
            No upcoming appointments. Make sure your <Link href="/pro/availability" className="underline">availability</Link> and <Link href="/pro/services" className="underline">services</Link> are set.
          </p>
        ) : (
          <ul className="mt-4 divide-y hairline border-y hairline">
            {upcoming.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-4 py-3">
                <span>
                  <span className="block font-medium">{b.client.name ?? "Client"}</span>
                  <span className="text-sm text-[var(--atmo-muted)]">{b.service.title}</span>
                </span>
                <span className="text-sm tabular-nums">{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: expert.timezone }).format(b.startsAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
