import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { availableSlots, roomOpen } from "@/lib/booking/bookings";
import { formatINR } from "@/lib/commerce/money";
import { getSetting } from "@/lib/platform/flags";
import { Container, Notice } from "@/components/ui/kit";
import { BookingActions, ReviewForm, MessageThread } from "./booking-actions";
import { nowMs } from "@/lib/clock";

export const metadata: Metadata = { title: "Consultation" };
export const dynamic = "force-dynamic";

export default async function BookingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ confirmed?: string }> }) {
  const [{ id }, { confirmed }] = await Promise.all([params, searchParams]);
  const viewer = await getViewer();
  if (!viewer) redirect(`/sign-in?callbackUrl=/bookings/${id}`);
  const b = await prisma.booking.findUnique({ where: { id }, include: { expert: true, service: true, review: true } });
  if (!b || b.clientId !== viewer.id) notFound();
  const [payment, messages, refundHours] = await Promise.all([
    prisma.payment.findFirst({ where: { purpose: "BOOKING", refId: b.id }, include: { refunds: true } }),
    prisma.consultationMessage.findMany({ where: { bookingId: b.id }, orderBy: { createdAt: "asc" } }),
    getSetting("cancellation_full_refund_hours"),
  ]);
  const tz = b.expert.timezone;
  const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeStyle: "short", timeZone: tz }).format(b.startsAt);
  const future = b.startsAt > new Date();
  const slots = b.status === "CONFIRMED" && future ? (await availableSlots(b.serviceId, 21)).map((s) => s.toISOString()) : [];
  const refundable = b.startsAt.getTime() - nowMs() >= refundHours * 3_600_000;

  return (
    <Container width="text" className="pb-24 pt-10 md:pt-16">
      <Link href="/bookings" className="t-eyebrow hover:underline">
        Consultations
      </Link>
      <h1 className="t-title mt-3">{b.service.title}</h1>
      <p className="mt-2">
        with{" "}
        <Link href={`/experts/${b.expert.slug}`} className="underline">
          {b.expert.displayName}
        </Link>
      </p>
      {confirmed && b.status === "CONFIRMED" && (
        <div className="mt-6">
          <Notice title="You're booked.">We&apos;ve added this to your Today page. You can join from here up to 15 minutes before it begins.</Notice>
        </div>
      )}
      {b.status === "PENDING_PAYMENT" && payment && (
        <div className="mt-6">
          {payment.status === "AWAITING_VERIFICATION" ? (
            <Notice title="Payment being checked">Your time is reserved while our finance team matches your UPI payment with the bank statement. You&apos;ll be notified when it&apos;s confirmed.</Notice>
          ) : (
            <Notice tone="caution" title="Waiting for payment">
              <Link href={`/checkout/${payment.id}`} className="underline">
                Complete payment
              </Link>{" "}
              to confirm this time.
            </Notice>
          )}
        </div>
      )}
      {b.expert.isDemo && (
        <div className="mt-6">
          <Notice tone="demo">Demonstration booking — no real consultation will take place.</Notice>
        </div>
      )}
      <dl className="mt-8 grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="label">When</dt>
          <dd>{when}</dd>
        </div>
        <div>
          <dt className="label">Status</dt>
          <dd className="capitalize">{b.status.toLowerCase().replace("_", " ")}</dd>
        </div>
        <div>
          <dt className="label">Format</dt>
          <dd>{b.service.format === "VIDEO" ? "Secure video" : b.service.format === "PHONE" ? "Phone" : "In person"} · {b.service.durationMin} min</dd>
        </div>
        <div>
          <dt className="label">Paid</dt>
          <dd>
            {payment ? `${formatINR(payment.amountPaise, { free: "Free" })} · ${payment.status.toLowerCase().replace("_", " ")}` : "—"}
            {payment?.invoiceNumber && (
              <>
                {" · "}
                <Link href={`/receipts/${payment.id}`} className="underline">
                  Receipt
                </Link>
              </>
            )}
          </dd>
        </div>
      </dl>

      {b.service.format === "VIDEO" && b.status === "CONFIRMED" && (
        <div className="mt-8">
          {roomOpen(b) ? (
            <Link href={`/bookings/room/${b.id}`} className="btn btn-primary">
              Join video consultation
            </Link>
          ) : (
            <p className="text-sm text-[var(--atmo-muted)]">{future ? "The video room opens 15 minutes before your consultation." : "The video room has closed."}</p>
          )}
        </div>
      )}

      {b.status === "CONFIRMED" && future && (
        <div className="mt-10 border-t hairline pt-8">
          <BookingActions bookingId={b.id} slots={slots} timeZone={tz} refundNote={refundable ? `Cancelling now gives a full refund.` : `It's less than ${refundHours} hours before your consultation, so cancelling now won't be refunded automatically.`} />
        </div>
      )}

      {b.status === "COMPLETED" && !b.review && (
        <div className="mt-10 border-t hairline pt-8">
          <h2 className="t-heading">How was it?</h2>
          <p className="mt-1 text-sm text-[var(--atmo-muted)]">Your review appears on the expert&apos;s profile as a verified review, with your first name only.</p>
          <ReviewForm bookingId={b.id} />
        </div>
      )}

      {b.status !== "PENDING_PAYMENT" && (
        <div className="mt-10 border-t hairline pt-8">
          <h2 className="t-heading">Messages</h2>
          <p className="mt-1 text-sm text-[var(--atmo-muted)]">Visible only to you and {b.expert.displayName}. Not for emergencies.</p>
          <MessageThread bookingId={b.id} viewerId={viewer.id} messages={messages.map((m) => ({ id: m.id, mine: m.senderId === viewer.id, body: m.body, at: m.createdAt.toISOString() }))} />
        </div>
      )}
    </Container>
  );
}
