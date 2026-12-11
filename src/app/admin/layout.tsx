import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getViewer, type Permission } from "@/lib/authz";
import { AdminNav } from "./admin-nav";

const SECTIONS: { title: string; links: [string, string, Permission][] }[] = [
  { title: "Overview", links: [["/admin", "Dashboard", "admin.access"], ["/admin/analytics", "Analytics", "admin.access"]] },
  { title: "People", links: [["/admin/users", "Users & roles", "users.view"], ["/admin/experts", "Expert verification", "experts.verify"], ["/admin/support", "Support tickets", "support.tickets"]] },
  { title: "Editorial", links: [["/admin/wisdom", "Wisdom & evidence", "evidence.review"], ["/admin/sanctuary", "Sanctuary practices", "practices.edit"], ["/admin/journeys", "Journeys", "journeys.edit"], ["/admin/content", "Studios review", "content.review"], ["/admin/distribution", "Distribution", "distribution.manage"], ["/admin/import", "Content import", "techniques.edit"]] },
  { title: "Programmes", links: [["/admin/academy", "Academy review", "courses.review"], ["/admin/events", "Events review", "events.manage"]] },
  { title: "Community", links: [["/admin/moderation", "Moderation & appeals", "moderation.act"], ["/admin/communities", "Communities", "moderation.act"]] },
  { title: "Commerce", links: [["/admin/finance", "Payments & payouts", "finance.view"], ["/admin/finance/upi", "UPI verification", "finance.view"], ["/admin/plans", "Plans, fees & coupons", "finance.plans"], ["/admin/bookings", "Bookings", "finance.view"]] },
  { title: "Intelligence", links: [["/admin/ai", "Temple Guide AI", "ai.configure"]] },
  { title: "Platform", links: [["/admin/settings", "Flags, settings & incidents", "platform.settings"], ["/admin/audit", "Audit log", "audit.view"]] },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in?callbackUrl=/admin");
  if (!viewer.permissions.has("admin.access")) redirect("/");
  const groups = SECTIONS.map((s) => ({ title: s.title, links: s.links.filter(([, , p]) => viewer.permissions.has(p)).map(([h, l]) => [h, l] as [string, string]) })).filter((g) => g.links.length);
  return (
    <div data-atmosphere="day" className="min-h-screen bg-[var(--atmo-bg)] text-[var(--atmo-ink)]">
      <div className="mx-auto grid max-w-[90rem] gap-8 px-4 pb-24 pt-6 sm:px-6 lg:grid-cols-[14rem_1fr] lg:pt-8">
        <aside className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto">
          <p className="t-eyebrow mb-4 px-3">Administration</p>
          <p className="mb-5 px-3 text-xs text-[var(--atmo-muted)]">{viewer.isSuperAdmin ? "Super administrator" : viewer.roles.map((r) => r.toLowerCase().replace("_", " ")).join(" · ")}</p>
          <details className="lg:hidden" open={false}>
            <summary className="btn btn-outline btn-sm mb-4 cursor-pointer list-none">Sections</summary>
            <AdminNav groups={groups} />
          </details>
          <div className="hidden lg:block"><AdminNav groups={groups} /></div>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
