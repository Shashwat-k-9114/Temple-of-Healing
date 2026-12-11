import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { formatINR } from "@/lib/commerce/money";
import { AdminTitle, Table, td } from "../ui";

export const metadata = { title: "Admin · Bookings" };

/** Operational view only — client notes and consultation messages are deliberately excluded. */
export default async function AdminBookings() {
  await requirePagePermission("finance.view");
  const bookings = await prisma.booking.findMany({ orderBy: { createdAt: "desc" }, take: 150, select: { id: true, startsAt: true, status: true, pricePaise: true, expert: { select: { displayName: true } }, service: { select: { title: true } } } });
  return (
    <div>
      <AdminTitle eyebrow="Commerce" title="Bookings" />
      <p className="mb-6 text-sm text-[var(--atmo-muted)]">Client notes and consultation messages are not visible to staff.</p>
      <Table head={["When", "Expert", "Service", "Price", "Status"]}>{bookings.map((b) => <tr key={b.id}><td className={td}>{b.startsAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}</td><td className={td}>{b.expert.displayName}</td><td className={td}>{b.service.title}</td><td className={td}>{formatINR(b.pricePaise, { free: "Free" })}</td><td className={td}>{b.status.toLowerCase().replace("_", " ")}</td></tr>)}</Table>
    </div>
  );
}
