import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { generateSlots } from "@/lib/booking/slots";
import { getSetting } from "@/lib/platform/flags";
import { refundPayment } from "@/lib/commerce/payments";

export class BookingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BookingError";
  }
}

const LIVE: Prisma.BookingWhereInput["status"] = { in: ["PENDING_PAYMENT", "CONFIRMED", "COMPLETED"] };

/** Releases expired payment holds so they stop blocking slots. */
export async function expireStaleHolds(expertId?: string) {
  await prisma.booking.updateMany({
    where: { status: "PENDING_PAYMENT", holdExpiresAt: { lt: new Date() }, ...(expertId ? { expertId } : {}) },
    data: { status: "EXPIRED" },
  });
}

export async function availableSlots(serviceId: string, days = 14, from = new Date()) {
  const service = await prisma.expertService.findUnique({
    where: { id: serviceId },
    include: { expert: { include: { availability: true } } },
  });
  if (!service || !service.active || service.expert.status !== "VERIFIED") return [];
  await expireStaleHolds(service.expertId);
  const busy = await prisma.booking.findMany({
    where: { expertId: service.expertId, status: LIVE, endsAt: { gt: from } },
    select: { startsAt: true, endsAt: true },
  });
  const lead = await getSetting("booking_min_lead_hours");
  return generateSlots({
    rules: service.expert.availability,
    busy,
    durationMin: service.durationMin,
    bufferMin: service.bufferMin,
    timeZone: service.expert.timezone,
    from,
    days,
    minLeadMinutes: lead * 60,
  });
}

function isExclusionViolation(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    return err.code === "P2010" || String(err.message).includes("Booking_no_overlap");
  }
  const msg = String((err as Error)?.message ?? "");
  return msg.includes("Booking_no_overlap") || msg.includes("23P01") || msg.includes("conflicting key value violates exclusion constraint");
}

/**
 * Places a short payment hold on a slot. Two clients racing for the same slot
 * cannot both succeed: the database exclusion constraint `Booking_no_overlap`
 * rejects the second insert atomically.
 */
export async function createBookingHold(params: { clientId: string; serviceId: string; startsAt: Date; note?: string; followUpConsent?: boolean }) {
  const service = await prisma.expertService.findUnique({ where: { id: params.serviceId }, include: { expert: true } });
  if (!service || !service.active) throw new BookingError("This service is not available.");
  if (service.expert.status !== "VERIFIED") throw new BookingError("This expert is not currently accepting bookings.");
  if (service.expert.userId === params.clientId) throw new BookingError("You can't book your own service.");

  const valid = (await availableSlots(service.id, 60)).some((s) => s.getTime() === params.startsAt.getTime());
  if (!valid) throw new BookingError("That time is no longer available. Please choose another.");

  const holdMinutes = await getSetting("booking_hold_minutes");
  const endsAt = new Date(params.startsAt.getTime() + service.durationMin * 60_000);
  try {
    return await prisma.booking.create({
      data: {
        expertId: service.expertId,
        serviceId: service.id,
        clientId: params.clientId,
        startsAt: params.startsAt,
        endsAt,
        pricePaise: service.pricePaise,
        clientNote: params.note?.slice(0, 2000) || null,
        followUpConsent: Boolean(params.followUpConsent),
        holdExpiresAt: new Date(Date.now() + holdMinutes * 60_000),
        meetingRoom: service.format === "VIDEO" ? randomBytes(18).toString("base64url") : null,
      },
    });
  } catch (err) {
    if (isExclusionViolation(err)) throw new BookingError("Someone else just booked that time. Please choose another.");
    throw err;
  }
}

export type BookingActor = { userId: string; asExpert: boolean };

async function loadForActor(bookingId: string, actor: BookingActor) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { expert: true, service: true } });
  if (!booking) throw new BookingError("Booking not found.");
  const isClient = booking.clientId === actor.userId;
  const isExpert = booking.expert.userId === actor.userId;
  if (actor.asExpert ? !isExpert : !isClient) throw new BookingError("Booking not found.");
  return booking;
}

export async function cancelBooking(bookingId: string, actor: BookingActor, reason: string) {
  const booking = await loadForActor(bookingId, actor);
  if (!["CONFIRMED", "PENDING_PAYMENT"].includes(booking.status)) throw new BookingError("This booking can't be cancelled.");
  if (booking.startsAt < new Date()) throw new BookingError("This consultation has already started.");

  await prisma.booking.update({
    where: { id: booking.id },
    data: { status: "CANCELLED", cancelledBy: actor.asExpert ? "expert" : "client", cancelReason: reason.slice(0, 500) },
  });

  const payment = await prisma.payment.findFirst({ where: { purpose: "BOOKING", refId: booking.id, status: "PAID" } });
  let refunded = false;
  if (payment) {
    const hours = await getSetting("cancellation_full_refund_hours");
    const eligible = actor.asExpert || booking.startsAt.getTime() - Date.now() >= hours * 3_600_000;
    if (eligible) {
      await refundPayment({ paymentId: payment.id, reason: `Cancelled by ${actor.asExpert ? "expert" : "client"}`, idempotencyKey: `cancel:${booking.id}`, approvedBy: null });
      refunded = true;
    }
  }
  const notifyUserId = actor.asExpert ? booking.clientId : booking.expert.userId;
  await prisma.notification.create({
    data: { userId: notifyUserId, kind: "booking", title: "A consultation was cancelled", href: actor.asExpert ? `/bookings/${booking.id}` : "/pro/bookings" },
  });
  return { refunded };
}

/** Moves a confirmed booking to a new slot atomically; the old slot is released only if the new one is secured. */
export async function rescheduleBooking(bookingId: string, clientId: string, newStart: Date) {
  const booking = await loadForActor(bookingId, { userId: clientId, asExpert: false });
  if (booking.status !== "CONFIRMED") throw new BookingError("Only confirmed bookings can be rescheduled.");
  const valid = (await availableSlots(booking.serviceId, 60)).some((s) => s.getTime() === newStart.getTime());
  if (!valid) throw new BookingError("That time is no longer available.");
  const endsAt = new Date(newStart.getTime() + booking.service.durationMin * 60_000);
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED", cancelledBy: "client", cancelReason: "Rescheduled" } });
      const next = await tx.booking.create({
        data: {
          expertId: booking.expertId,
          serviceId: booking.serviceId,
          clientId: booking.clientId,
          startsAt: newStart,
          endsAt,
          status: "CONFIRMED",
          pricePaise: booking.pricePaise,
          clientNote: booking.clientNote,
          followUpConsent: booking.followUpConsent,
          meetingRoom: booking.meetingRoom,
          rescheduledFromId: booking.id,
        },
      });
      await tx.payment.updateMany({ where: { purpose: "BOOKING", refId: booking.id }, data: { refId: next.id } });
      return next;
    });
  } catch (err) {
    if (isExclusionViolation(err)) throw new BookingError("Someone else just booked that time.");
    throw err;
  }
}

export async function completeBooking(bookingId: string, expertUserId: string, outcome: "COMPLETED" | "NO_SHOW") {
  const booking = await loadForActor(bookingId, { userId: expertUserId, asExpert: true });
  if (booking.status !== "CONFIRMED") throw new BookingError("Only confirmed bookings can be closed.");
  if (booking.startsAt > new Date()) throw new BookingError("You can close a booking once it has started.");
  return prisma.booking.update({ where: { id: booking.id }, data: { status: outcome } });
}

/** Video room access window: 15 minutes before start until 30 minutes after end, participants only. */
export function roomOpen(booking: { startsAt: Date; endsAt: Date; status: string }, now = new Date()): boolean {
  return (
    booking.status === "CONFIRMED" &&
    now.getTime() >= booking.startsAt.getTime() - 15 * 60_000 &&
    now.getTime() <= booking.endsAt.getTime() + 30 * 60_000
  );
}
