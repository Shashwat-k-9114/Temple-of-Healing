import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { roomOpen } from "@/lib/booking/bookings";
import { formatINR } from "@/lib/commerce/money";
import { requireExpert } from "../../lib";
import { MessageThread } from "@/app/bookings/[id]/booking-actions";
import { ExpertBookingActions } from "./expert-booking-actions";

export const metadata: Metadata = { title: "Appointment" };
export const dynamic = "force-dynamic";

export default async function ProBookingDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { viewer, expert } = await requireExpert();
  const b = await prisma.booking.findUnique({ where: { id }, include: { service: true, client: { select: { name: true } } } });
  if (!b || b.expertId !== expert.id) notFound();
  const [messages, payment] = await Promise.all([
    prisma.consultationMessage.findMany({ where: { bookingId: b.id }, orderBy: { createdAt: "asc" } }),
    prisma.payment.findFirst({ where: { purpose: "BOOKING", refId: b.id } }),
  ]);
  return (
    <div className="max-w-2xl">
      <Link href="/pro/bookings" className="t-eyebrow hover:underline">Appointments</Link>
      <h1 className="t-title mt-2">{b.client.name ?? "Client"}</h1>
      <p className="mt-1 text-[var(--atmo-muted)]">{b.service.title} · {new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeStyle: "short", timeZone: expert.timezone }).format(b.startsAt)}</p>
      <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-3">
        <div><dt className="label">Status</dt><dd className="capitalize">{b.status.toLowerCase().replace("_", " ")}</dd></div>
        <div><dt className="label">Your share</dt><dd>{payment ? formatINR(payment.amountPaise - payment.platformFeePaise - payment.taxPaise) : "—"}</dd></div>
        <div><dt className="label">Follow-up consent</dt><dd>{b.followUpConsent ? "Yes" : "No"}</dd></div>
      </dl>
      {b.clientNote && (
        <div className="surface mt-6 p-4 text-sm">
          <p className="label">Client&apos;s note (confidential)</p>
          <p className="whitespace-pre-line">{b.clientNote}</p>
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        {b.service.format === "VIDEO" && roomOpen(b) && <Link href={`/bookings/room/${b.id}`} className="btn btn-primary">Open video room</Link>}
        <ExpertBookingActions bookingId={b.id} status={b.status} started={b.startsAt <= new Date()} />
      </div>
      <section className="mt-10 border-t hairline pt-8">
        <h2 className="t-heading">Messages</h2>
        <p className="mt-1 text-sm text-[var(--atmo-muted)]">Private between you and your client. {b.followUpConsent ? "" : "After the session, you can only reply to messages the client starts."}</p>
        <MessageThread bookingId={b.id} viewerId={viewer.id} messages={messages.map((m) => ({ id: m.id, mine: m.senderId === viewer.id, body: m.body, at: m.createdAt.toISOString() }))} />
      </section>
    </div>
  );
}
