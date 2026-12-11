import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { decideEvent } from "@/lib/actions/events";
import { formatINR } from "@/lib/commerce/money";
import { AdminTitle, Table, td } from "../ui";
import { ActionForm } from "../actions-ui";

export const metadata = { title: "Admin · Events" };

export default async function AdminEvents() {
  await requirePagePermission("events.manage");
  const events = await prisma.event.findMany({ orderBy: { startsAt: "desc" }, take: 100, include: { _count: { select: { registrations: { where: { status: { in: ["CONFIRMED", "ATTENDED", "PENDING_PAYMENT"] } } } } } } });
  return (
    <div>
      <AdminTitle eyebrow="Programmes" title="Events" />
      <Table head={["Event", "When", "Organiser", "Price", "Registered", "Status", "Decision"]}>
        {events.map((e) => (
          <tr key={e.id}>
            <td className={td}><Link href={`/experiences/${e.slug}`} className="underline">{e.title}</Link></td>
            <td className={td}>{e.startsAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}</td>
            <td className={td}>{e.organizerName}</td>
            <td className={td}>{formatINR(e.pricePaise, { free: "Free" })}</td>
            <td className={td}>{e._count.registrations}/{e.capacity}</td>
            <td className={td}>{e.status.toLowerCase()}</td>
            <td className={td}>{e.status === "IN_REVIEW" && <ActionForm action={decideEvent} className="flex gap-1" success="Done."><input type="hidden" name="id" value={e.id} /><button name="decision" value="publish" className="btn btn-outline btn-sm">Publish</button><button name="decision" value="return" className="btn btn-quiet btn-sm">Return</button></ActionForm>}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
