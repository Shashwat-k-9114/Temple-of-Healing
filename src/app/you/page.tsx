import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { signOut } from "@/lib/auth";
import { entitlementsFor } from "@/lib/commerce/entitlements";
import { Container } from "@/components/ui/kit";
import { IconArrow } from "@/components/ui/icons";

export const metadata: Metadata = { title: "You" };

export default async function YouPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in?callbackUrl=/you");
  const [journalCount, journeys, bookings, saved, sessions, sub, expert, ents] = await Promise.all([
    prisma.journalEntry.count({ where: { userId: viewer.id } }),
    prisma.journeyEnrollment.findMany({ where: { userId: viewer.id, completedAt: null }, include: { journey: true } }),
    prisma.booking.count({ where: { clientId: viewer.id, status: "CONFIRMED", startsAt: { gte: new Date() } } }),
    prisma.favorite.count({ where: { userId: viewer.id } }),
    prisma.practiceSession.aggregate({ where: { userId: viewer.id, completedAt: { not: null } }, _count: true, _sum: { secondsPracticed: true } }),
    prisma.subscription.findFirst({ where: { userId: viewer.id, status: { in: ["ACTIVE", "TRIALING"] }, plan: { audience: "CONSUMER" } }, include: { plan: true } }),
    prisma.expertProfile.findUnique({ where: { userId: viewer.id }, select: { status: true } }),
    entitlementsFor(viewer.id),
  ]);
  const rows: [string, string, string][] = [
    ["/journal", "Journal", journalCount ? `${journalCount} private ${journalCount === 1 ? "entry" : "entries"}` : "Private, and yours alone"],
    ["/journeys", "Journeys", journeys.length ? journeys.map((j) => j.journey.title).join(" · ") : "None in progress"],
    ["/bookings", "Consultations", bookings ? `${bookings} upcoming` : "Your bookings and history"],
    ["/you/saved", "Saved", saved ? `${saved} saved` : "Practices, traditions and articles you bookmark"],
    ["/you/insights", "Check-ins", "Your mood and energy notes"],
    ["/academy/my", "Learning", "Courses you're enrolled in"],
    ["/membership", "Membership", sub ? `${sub.plan.name} · renews ${sub.currentPeriodEnd.toLocaleDateString("en-IN")}` : ents.size ? "Active" : "Temple Free"],
    ["/you/settings", "Preferences", "What brings you here, time, language, atmosphere"],
    ["/you/privacy", "Privacy & data", "Guide access, memory, export and deletion"],
    ["/settings", "Account", "Name, accessibility and account deletion"],
    [expert ? "/pro" : "/pro/apply", expert ? "Professional dashboard" : "For professionals", expert ? `Profile ${expert.status.toLowerCase().replace("_", " ")}` : "Offer your services on Temple of Healing"],
  ];
  if (viewer.permissions.has("admin.access")) rows.push(["/admin", "Administration", viewer.isSuperAdmin ? "Super administrator" : viewer.roles.map((r) => r.toLowerCase()).join(", ")]);

  return (
    <Container width="narrow" className="pb-24 pt-10 md:pt-16">
      <p className="t-eyebrow">You</p>
      <h1 className="t-title mt-3">{viewer.name ?? viewer.email}</h1>
      <p className="mt-3 text-[var(--atmo-muted)]">
        {sessions._count ? `${sessions._count} practices completed · ${Math.round((sessions._sum.secondsPracticed ?? 0) / 60)} minutes of quiet.` : "Your practice history will gather here."}
      </p>
      <ul className="mt-10 divide-y hairline border-y hairline">
        {rows.map(([href, title, sub]) => (
          <li key={href}>
            <Link href={href} className="group flex items-center justify-between gap-4 py-5">
              <span>
                <span className="block font-display text-xl">{title}</span>
                <span className="mt-0.5 block text-sm text-[var(--atmo-muted)]">{sub}</span>
              </span>
              <IconArrow size={18} className="text-[var(--atmo-muted)] transition-transform group-hover:translate-x-1" />
            </Link>
          </li>
        ))}
      </ul>
      <form
        className="mt-10"
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/" });
        }}
      >
        <button type="submit" className="btn btn-outline">
          Sign out
        </button>
      </form>
    </Container>
  );
}
