"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireViewer, requirePermission, audit } from "@/lib/authz";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createPayment } from "@/lib/commerce/payments";

/**
 * Registration is capacity-safe: the event row is locked (SELECT … FOR UPDATE)
 * while seats are counted, so concurrent registrations can never oversell.
 * Free events confirm immediately; paid events hold a seat as PENDING_PAYMENT.
 */
export async function registerForEvent(eventId: string) {
  const viewer = await requireViewer();
  enforceRateLimit(`event:register:${viewer.id}`, 20, 60 * 60_000);
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${eventId} FOR UPDATE`;
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event || event.status !== "PUBLISHED" || event.startsAt < new Date()) throw new Error("Registration is closed.");
    const existing = await tx.eventRegistration.findUnique({ where: { eventId_userId: { eventId, userId: viewer.id } } });
    if (existing && existing.status !== "CANCELLED") return { reg: existing, event };
    const taken = await tx.eventRegistration.count({ where: { eventId, status: { in: ["CONFIRMED", "PENDING_PAYMENT", "ATTENDED"] } } });
    const status = taken >= event.capacity ? "WAITLISTED" : event.pricePaise > 0 ? "PENDING_PAYMENT" : "CONFIRMED";
    const reg = existing
      ? await tx.eventRegistration.update({ where: { id: existing.id }, data: { status } })
      : await tx.eventRegistration.create({ data: { eventId, userId: viewer.id, status } });
    return { reg, event };
  });
  revalidatePath(`/experiences/${result.event.slug}`);
  if (result.reg.status === "PENDING_PAYMENT") {
    const payment = await createPayment({
      userId: viewer.id,
      purpose: "EVENT",
      refId: result.reg.id,
      listPricePaise: result.event.pricePaise,
      payeeExpertId: result.event.organizerId,
      commissionScope: result.event.organizerId ? "EVENT" : null,
      idempotencyKey: `event:${result.reg.id}`,
    });
    redirect(`/checkout/${payment.id}`);
  }
  return { status: result.reg.status };
}

export async function cancelRegistration(eventId: string) {
  const viewer = await requireViewer();
  const promoted = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${eventId} FOR UPDATE`;
    const reg = await tx.eventRegistration.findUnique({ where: { eventId_userId: { eventId, userId: viewer.id } } });
    if (!reg || reg.status === "CANCELLED") return null;
    await tx.eventRegistration.update({ where: { id: reg.id }, data: { status: "CANCELLED" } });
    if (reg.status === "WAITLISTED") return null;
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
    const next = await tx.eventRegistration.findFirst({ where: { eventId, status: "WAITLISTED" }, orderBy: { createdAt: "asc" } });
    if (!next) return null;
    await tx.eventRegistration.update({ where: { id: next.id }, data: { status: event.pricePaise > 0 ? "PENDING_PAYMENT" : "CONFIRMED" } });
    await tx.notification.create({ data: { userId: next.userId, kind: "event", title: event.pricePaise > 0 ? `A place opened at ${event.title} — complete payment to confirm` : `You're in: a place opened at ${event.title}`, href: `/experiences/${event.slug}` } });
    return next.id;
  });
  // Refund paid registrations per policy (full refund if > 24h before start).
  const reg = await prisma.eventRegistration.findUnique({ where: { eventId_userId: { eventId, userId: viewer.id } }, include: { event: true } });
  if (reg?.paymentId && reg.event.startsAt.getTime() - Date.now() > 24 * 3_600_000) {
    const { refundPayment } = await import("@/lib/commerce/payments");
    await refundPayment({ paymentId: reg.paymentId, reason: "Event registration cancelled", idempotencyKey: `event-cancel:${reg.id}`, approvedBy: null }).catch(() => {});
  }
  revalidatePath("/experiences");
  return { promoted: Boolean(promoted) };
}

export async function eventFeedback(fd: FormData) {
  const viewer = await requireViewer();
  const eventId = z.string().parse(fd.get("eventId"));
  const rating = z.coerce.number().int().min(1).max(5).parse(fd.get("rating"));
  const feedback = z.string().trim().max(2000).optional().parse(fd.get("feedback") || undefined);
  const reg = await prisma.eventRegistration.findUnique({ where: { eventId_userId: { eventId, userId: viewer.id } }, include: { event: true } });
  if (!reg || !["CONFIRMED", "ATTENDED"].includes(reg.status) || reg.event.endsAt > new Date()) throw new Error("Feedback opens after the event.");
  await prisma.eventRegistration.update({ where: { id: reg.id }, data: { feedbackRating: rating, feedback } });
  revalidatePath(`/experiences/${reg.event.slug}`);
}

async function organiserEvent(eventId: string) {
  const viewer = await requireViewer();
  const event = await prisma.event.findUnique({ where: { id: eventId }, include: { organizer: true } });
  if (!event) throw new Error("Not found.");
  if (event.organizer?.userId !== viewer.id && !viewer.permissions.has("events.manage")) throw new Error("Not found.");
  return { viewer, event };
}

export async function markAttendance(registrationId: string, attended: boolean) {
  const reg = await prisma.eventRegistration.findUniqueOrThrow({ where: { id: registrationId } });
  await organiserEvent(reg.eventId);
  await prisma.eventRegistration.update({ where: { id: registrationId }, data: { status: attended ? "ATTENDED" : "CONFIRMED" } });
  revalidatePath(`/pro/events/${reg.eventId}`);
}

const EventSchema = z.object({
  title: z.string().trim().min(3).max(140),
  summary: z.string().trim().min(10).max(300),
  description: z.string().trim().min(20).max(8000),
  kind: z.enum(["workshop", "masterclass", "group_meditation", "yoga", "webinar", "discussion", "retreat"]),
  format: z.enum(["ONLINE", "IN_PERSON", "HYBRID"]),
  startsAt: z.string().min(1),
  durationMin: z.coerce.number().int().min(15).max(60 * 24 * 14),
  capacity: z.coerce.number().int().min(1).max(10000),
  priceRupees: z.coerce.number().min(0).max(500000),
  venue: z.string().trim().max(200).optional(),
  city: z.string().trim().max(80).optional(),
});

export async function createEvent(fd: FormData) {
  const viewer = await requireViewer();
  const expert = await prisma.expertProfile.findUnique({ where: { userId: viewer.id } });
  if (expert?.status !== "VERIFIED" && !viewer.permissions.has("events.manage")) throw new Error("Only verified experts and approved organisers can create events.");
  const d = EventSchema.parse({ ...Object.fromEntries(fd), venue: fd.get("venue") || undefined, city: fd.get("city") || undefined });
  const startsAt = new Date(`${d.startsAt}:00+05:30`);
  if (Number.isNaN(startsAt.getTime()) || startsAt < new Date()) throw new Error("Choose a future start time.");
  const base = d.title.toLowerCase().replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 60);
  const ev = await prisma.event.create({
    data: {
      slug: `${base}-${randomBytes(2).toString("hex")}`,
      title: d.title,
      summary: d.summary,
      description: d.description,
      kind: d.kind,
      format: d.format,
      startsAt,
      endsAt: new Date(startsAt.getTime() + d.durationMin * 60_000),
      capacity: d.capacity,
      pricePaise: Math.round(d.priceRupees * 100),
      venue: d.venue,
      city: d.city,
      onlineRoom: d.format !== "IN_PERSON" ? `toh-${randomBytes(12).toString("base64url")}` : null,
      organizerId: expert?.id ?? null,
      organizerName: expert?.displayName ?? "Temple of Healing",
      status: viewer.permissions.has("events.manage") ? "PUBLISHED" : "IN_REVIEW",
    },
  });
  await audit(viewer.id, "event.created", "Event", ev.id);
  redirect(`/pro/events/${ev.id}`);
}

export async function cancelEvent(eventId: string) {
  const { viewer, event } = await organiserEvent(eventId);
  await prisma.event.update({ where: { id: eventId }, data: { status: "CANCELLED" } });
  const regs = await prisma.eventRegistration.findMany({ where: { eventId, status: { in: ["CONFIRMED", "PENDING_PAYMENT", "WAITLISTED"] } } });
  const { refundPayment } = await import("@/lib/commerce/payments");
  for (const r of regs) {
    await prisma.eventRegistration.update({ where: { id: r.id }, data: { status: "CANCELLED" } });
    if (r.paymentId) await refundPayment({ paymentId: r.paymentId, reason: "Event cancelled by organiser", idempotencyKey: `event-cancelled:${r.id}`, approvedBy: viewer.id }).catch(() => {});
    await prisma.notification.create({ data: { userId: r.userId, kind: "event", title: `${event.title} has been cancelled${r.paymentId ? " — you've been refunded" : ""}`, href: "/experiences" } });
  }
  await audit(viewer.id, "event.cancelled", "Event", eventId, { registrations: regs.length });
  revalidatePath(`/pro/events/${eventId}`);
}

export async function decideEvent(fd: FormData) {
  const viewer = await requirePermission("events.manage");
  const id = z.string().parse(fd.get("id"));
  const publish = fd.get("decision") === "publish";
  await prisma.event.update({ where: { id }, data: { status: publish ? "PUBLISHED" : "DRAFT" } });
  await audit(viewer.id, publish ? "event.published" : "event.returned", "Event", id);
  revalidatePath("/admin/events");
  revalidatePath("/experiences");
}
