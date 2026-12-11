import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireExpert } from "../lib";

export const metadata: Metadata = { title: "Appointments" };

export default async function ProBookings({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  const { expert } = await requireExpert();
  const now = new Date();
  const past = view === "past";
  const bookings = await prisma.booking.findMany({
    where: { expertId: expert.id, status: { notIn: ["EXPIRED", "PENDING_PAYMENT"] }, ...(past ? { startsAt: { lt: now } } : { startsAt: { gte: new Date(now.getTime() - 3 * 3_600_000) } }) },
    orderBy: { startsAt: past ? "desc" : "asc" },
    include: { service: true, client: { select: { name: true, email: true } } },
    take: 100,
  });
  const fmt = (d: Date) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: expert.timezone }).format(d);
  return (
    <div>
      <p className="t-eyebrow">Appointments</p>
      <h1 className="t-title mt-2">{past ? "Past appointments" : "Upcoming appointments"}</h1>
      <div className="mt-5 flex gap-2">
        <Link href="/pro/bookings" className="chip" aria-pressed={!past}>Upcoming</Link>
        <Link href="/pro/bookings?view=past" className="chip" aria-pressed={past}>Past</Link>
      </div>
      {bookings.length === 0 ? (
        <p className="mt-8 text-sm text-[var(--atmo-muted)]">Nothing here yet.</p>
      ) : (
        <ul className="mt-6 divide-y hairline border-y hairline">
          {bookings.map((b) => (
            <li key={b.id}>
              <Link href={`/pro/bookings/${b.id}`} className="grid grid-cols-[1fr_auto] items-center gap-3 py-4 hover:bg-[color-mix(in_oklab,var(--atmo-ink)_3%,transparent)]">
                <span>
                  <span className="block font-medium">{b.client.name ?? "Client"} · {b.service.title}</span>
                  <span className="text-sm text-[var(--atmo-muted)]">{fmt(b.startsAt)}</span>
                </span>
                <span className="badge capitalize">{b.status.toLowerCase().replace("_", " ")}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
