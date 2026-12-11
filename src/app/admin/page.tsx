import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { ledgerBalance } from "@/lib/commerce/payments";
import { formatINR } from "@/lib/commerce/money";
import { guideStatus } from "@/lib/ai/pipeline";
import { razorpayConfigured } from "@/lib/commerce/providers";
import { isEnabled } from "@/lib/platform/flags";
import { isMediaUploadEnabled } from "@/lib/storage/media";
import { Stat } from "@/components/ui/kit";
import { AdminTitle } from "./ui";
import { upiConfigured } from "@/lib/commerce/upi";
import { Notice } from "@/components/ui/kit";
import { daysAgo } from "@/lib/clock";

export const metadata: Metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { denied } = await searchParams;
  const viewer = await requirePagePermission("admin.access");
  const week = daysAgo(7);
  const [users, newUsers, activePractisers, completed, helpful, pendingExperts, contentReview, openReports, heldPosts, tickets, revenue, subs, aiStatus, paymentsLive, demo, upiOn, upiWaiting, upiRefunds] = await Promise.all([
    prisma.user.count({ where: { deletedAt: null, isDemoUser: false } }),
    prisma.user.count({ where: { createdAt: { gte: week }, isDemoUser: false } }),
    prisma.practiceSession.groupBy({ by: ["userId"], where: { startedAt: { gte: week } } }).then((r) => r.length),
    prisma.practiceSession.count({ where: { completedAt: { gte: week } } }),
    prisma.practiceSession.aggregate({ where: { helpfulness: { not: null }, startedAt: { gte: daysAgo(30) } }, _avg: { helpfulness: true }, _count: true }),
    prisma.expertProfile.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } }),
    prisma.contentItem.count({ where: { status: "IN_REVIEW" } }),
    prisma.report.count({ where: { status: { in: ["OPEN", "APPEALED"] } } }),
    prisma.post.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.supportTicket.count({ where: { status: { in: ["OPEN", "PENDING"] } } }),
    viewer.permissions.has("finance.view") ? ledgerBalance("platform_revenue") : Promise.resolve(null),
    prisma.subscription.count({ where: { status: "ACTIVE", plan: { pricePaise: { gt: 0 } } } }),
    guideStatus(),
    isEnabled("payments_live"),
    isEnabled("demo_content"),
    isEnabled("payments_upi_direct"),
    prisma.payment.count({ where: { provider: "upi", status: "AWAITING_VERIFICATION" } }),
    prisma.refund.count({ where: { status: "pending", payment: { provider: "upi" } } }),
  ]);
  const queues: [string, number, string, boolean][] = [
    ["Experts awaiting verification", pendingExperts, "/admin/experts", viewer.permissions.has("experts.verify")],
    ["Studios pieces in review", contentReview, "/admin/content", viewer.permissions.has("content.review")],
    ["Open reports & appeals", openReports, "/admin/moderation", viewer.permissions.has("moderation.act")],
    ["Posts held by screening", heldPosts, "/admin/moderation", viewer.permissions.has("moderation.act")],
    ["Open support tickets", tickets, "/admin/support", viewer.permissions.has("support.tickets")],
    ["UPI payments to verify", upiWaiting, "/admin/finance/upi", viewer.permissions.has("finance.view")],
    ["UPI refunds to send", upiRefunds, "/admin/finance/upi", viewer.permissions.has("finance.view")],
  ];
  return (
    <div>
      <AdminTitle eyebrow="Administration" title="Today at the temple" />
      {denied && (
        <div className="mb-6">
          <Notice tone="caution" title="That area is outside your role">
            Your staff role doesn&apos;t include <code>{denied}</code>. Ask a super-administrator if you need it — roles are kept narrow on purpose.
          </Notice>
        </div>
      )}
      <p className="mb-8 max-w-3xl text-sm text-[var(--atmo-muted)]">Our primary measure is whether people found practice helpful — by their own account — not time on site.</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Members" value={users} hint={`${newUsers} joined this week`} />
        <Stat label="People who practised (7 days)" value={activePractisers} hint={`${completed} sessions completed`} />
        <Stat label="Reported helpfulness (30 days)" value={helpful._avg.helpfulness ? `${helpful._avg.helpfulness.toFixed(1)} / 5` : "—"} hint={`${helpful._count} voluntary ratings`} />
        <Stat label={revenue === null ? "Paying members" : "Platform revenue (net)"} value={revenue === null ? subs : formatINR(-revenue)} hint={revenue === null ? undefined : `${subs} paying members`} />
      </div>
      <section className="mt-10 grid gap-8 xl:grid-cols-2">
        <div>
          <h2 className="t-heading">Queues</h2>
          <ul className="mt-4 divide-y hairline border-y hairline">
            {queues.filter((q) => q[3]).map(([l, n, href]) => (<li key={l}><Link href={href} className="flex justify-between py-3 hover:underline"><span>{l}</span><span className={`font-semibold ${n ? "text-[var(--earth-deep)]" : "text-[var(--atmo-muted)]"}`}>{n}</span></Link></li>))}
          </ul>
        </div>
        <div>
          <h2 className="t-heading">System status</h2>
          <ul className="mt-4 divide-y hairline border-y hairline text-sm">
            <li className="flex justify-between py-3"><span>Temple Guide AI</span><span>{aiStatus.available ? "Available" : `Unavailable — ${aiStatus.reason?.replace("_", " ")}${aiStatus.missingEnv ? ` (${aiStatus.missingEnv.join(", ")})` : ""}`}</span></li>
            <li className="flex justify-between py-3"><span>Payments</span><span>{paymentsLive && razorpayConfigured() ? "Live (Razorpay)" : upiOn && upiConfigured() ? "Direct UPI (zero fee, manually verified)" : paymentsLive ? "Live flag on, but keys missing → test mode" : "Test mode (no money moves)"}</span></li>
            <li className="flex justify-between py-3"><span>Media uploads</span><span>{isMediaUploadEnabled() ? (process.env.BLOB_READ_WRITE_TOKEN ? "Vercel Blob" : "Local (development)") : "Disabled — BLOB_READ_WRITE_TOKEN missing"}</span></li>
            <li className="flex justify-between py-3"><span>Email</span><span>{process.env.EMAIL_SERVER ? "SMTP configured" : "Console links (demo)"}</span></li>
            <li className="flex justify-between py-3"><span>Demonstration content</span><span>{demo ? "Visible (turn off before launch)" : "Hidden"}</span></li>
          </ul>
        </div>
      </section>
    </div>
  );
}
