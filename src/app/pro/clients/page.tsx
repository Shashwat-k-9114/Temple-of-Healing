import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireExpert } from "../lib";

export const metadata: Metadata = { title: "Clients" };

/**
 * Client relationship view — deliberately minimal: only what the client
 * shared through bookings with THIS expert. No journal, check-in, Guide or
 * other-platform data is ever visible here.
 */
export default async function ClientsPage() {
  const { expert } = await requireExpert();
  const bookings = await prisma.booking.findMany({ where: { expertId: expert.id, status: { in: ["CONFIRMED", "COMPLETED", "NO_SHOW"] } }, include: { client: { select: { id: true, name: true } } }, orderBy: { startsAt: "desc" } });
  const map = new Map<string, { name: string; sessions: number; last: Date; consent: boolean; lastBooking: string }>();
  for (const b of bookings) {
    const e = map.get(b.clientId);
    if (e) {
      e.sessions++;
      e.consent ||= b.followUpConsent;
    } else map.set(b.clientId, { name: b.client.name ?? "Client", sessions: 1, last: b.startsAt, consent: b.followUpConsent, lastBooking: b.id });
  }
  return (
    <div>
      <p className="t-eyebrow">Clients</p>
      <h1 className="t-title mt-2">The people you work with</h1>
      <p className="mt-2 max-w-2xl text-sm text-[var(--atmo-muted)]">You see only what clients share through their bookings with you. Follow-up messages are available where the client has consented.</p>
      {map.size === 0 ? (
        <p className="mt-8 text-sm text-[var(--atmo-muted)]">No clients yet.</p>
      ) : (
        <table className="mt-8 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-[0.12em] text-[var(--atmo-muted)]">
            <tr><th className="py-2 font-semibold">Client</th><th className="font-semibold">Sessions</th><th className="font-semibold">Most recent</th><th className="font-semibold">Follow-up</th></tr>
          </thead>
          <tbody className="divide-y hairline border-y hairline">
            {[...map.values()].map((c) => (
              <tr key={c.lastBooking}>
                <td className="py-3"><Link href={`/pro/bookings/${c.lastBooking}`} className="underline">{c.name}</Link></td>
                <td>{c.sessions}</td>
                <td>{c.last.toLocaleDateString("en-IN")}</td>
                <td>{c.consent ? "Consented" : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
