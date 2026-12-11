import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatINR } from "@/lib/commerce/money";
import { requireExpert } from "../lib";

export const metadata = { title: "Events" };

export default async function ProEvents() {
  const { expert } = await requireExpert();
  const events = await prisma.event.findMany({ where: { organizerId: expert.id }, orderBy: { startsAt: "desc" }, include: { _count: { select: { registrations: { where: { status: { in: ["CONFIRMED", "ATTENDED", "PENDING_PAYMENT"] } } } } } } });
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="t-eyebrow">Events</p><h1 className="t-title mt-2">Workshops, sittings and retreats</h1></div>{expert.status === "VERIFIED" && <Link href="/pro/events/new" className="btn btn-primary">New event</Link>}</div>
      <ul className="mt-8 divide-y hairline border-y hairline">
        {events.map((e) => (<li key={e.id}><Link href={`/pro/events/${e.id}`} className="flex justify-between gap-3 py-4"><span><span className="block font-display text-lg">{e.title}</span><span className="text-sm text-[var(--atmo-muted)]">{e.startsAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })} · {e._count.registrations}/{e.capacity} · {formatINR(e.pricePaise, { free: "Free" })}</span></span><span className="badge self-center capitalize">{e.status.toLowerCase().replace("_", " ")}</span></Link></li>))}
        {events.length === 0 && <li className="py-6 text-sm text-[var(--atmo-muted)]">No events yet.</li>}
      </ul>
    </div>
  );
}
