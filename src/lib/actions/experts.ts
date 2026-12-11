"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireViewer, audit } from "@/lib/authz";
import { enforceRateLimit } from "@/lib/rate-limit";
import { storeMedia } from "@/lib/storage/media";
import { isEnabled } from "@/lib/platform/flags";
import { createBookingHold, cancelBooking, rescheduleBooking, completeBooking, BookingError } from "@/lib/booking/bookings";
import { createPayment, markPaymentPaid, PaymentError } from "@/lib/commerce/payments";

const list = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);

const ProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  headline: z.string().trim().min(10).max(160),
  kind: z.enum(["REGULATED_CLINICAL", "WELLBEING"]),
  profession: z.string().trim().min(2).max(80),
  specialisations: z.array(z.string().trim().toLowerCase().max(40)).max(12),
  languages: z.array(z.string().trim().max(30)).min(1).max(12),
  bio: z.string().trim().min(80).max(4000),
  yearsExperience: z.coerce.number().int().min(0).max(70).optional(),
  city: z.string().trim().max(80).optional(),
  introVideoUrl: z
    .string()
    .trim()
    .url()
    .refine((u) => /^https:\/\/(www\.)?(youtube\.com|youtu\.be|vimeo\.com)\//.test(u), "Use a YouTube or Vimeo link")
    .optional(),
});

function parseProfile(fd: FormData) {
  return ProfileSchema.parse({
    displayName: fd.get("displayName"),
    headline: fd.get("headline"),
    kind: fd.get("kind"),
    profession: fd.get("profession"),
    specialisations: list(fd.get("specialisations")),
    languages: list(fd.get("languages")),
    bio: fd.get("bio"),
    yearsExperience: fd.get("yearsExperience") || undefined,
    city: fd.get("city") || undefined,
    introVideoUrl: fd.get("introVideoUrl") || undefined,
  });
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .slice(0, 50);
}

export async function applyAsExpert(fd: FormData) {
  const viewer = await requireViewer();
  if (!(await isEnabled("expert_applications"))) throw new Error("Applications are paused right now.");
  enforceRateLimit(`expert:apply:${viewer.id}`, 5, 60 * 60_000);
  const existing = await prisma.expertProfile.findUnique({ where: { userId: viewer.id } });
  if (existing) redirect("/pro/profile");
  const data = parseProfile(fd);
  let slug = slugify(data.displayName) || "expert";
  if (await prisma.expertProfile.findUnique({ where: { slug } })) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
  const expert = await prisma.expertProfile.create({ data: { ...data, userId: viewer.id, slug, status: "DRAFT" } });
  await audit(viewer.id, "expert.applied", "ExpertProfile", expert.id);
  redirect("/pro/profile?created=1");
}

async function myExpert(userId: string) {
  const e = await prisma.expertProfile.findUnique({ where: { userId } });
  if (!e) throw new Error("No professional profile.");
  return e;
}

export async function updateExpertProfile(fd: FormData) {
  const viewer = await requireViewer();
  const expert = await myExpert(viewer.id);
  const data = parseProfile(fd);
  // Changing the regulated/non-regulated category or profession of a verified profile requires re-verification.
  const material = expert.status === "VERIFIED" && (data.kind !== expert.kind || data.profession !== expert.profession);
  await prisma.expertProfile.update({
    where: { id: expert.id },
    data: { ...data, ...(material ? { status: "SUBMITTED", verifiedAt: null, statusReason: "Re-verification required after profession change." } : {}) },
  });
  if (material) await audit(viewer.id, "expert.reverification_triggered", "ExpertProfile", expert.id);
  revalidatePath("/pro/profile");
  revalidatePath(`/experts/${expert.slug}`);
}

export async function uploadExpertPhoto(fd: FormData) {
  const viewer = await requireViewer();
  const expert = await myExpert(viewer.id);
  const file = fd.get("photo");
  if (!(file instanceof File) || file.size === 0) throw new Error("Choose a photo.");
  if (!file.type.startsWith("image/")) throw new Error("Photos must be JPEG, PNG or WebP.");
  const stored = await storeMedia(viewer.id, file);
  const asset = await prisma.mediaAsset.create({ data: { userId: viewer.id, kind: "EXPERT_PHOTO", storagePath: stored.storagePath, adapter: stored.adapter, mimeType: file.type, byteSize: file.size } });
  await prisma.expertProfile.update({ where: { id: expert.id }, data: { photoUrl: `/api/public-media/${asset.id}` } });
  revalidatePath("/pro/profile");
  revalidatePath(`/experts/${expert.slug}`);
}

const CredentialSchema = z.object({
  type: z.enum(["degree", "registration", "license", "certification", "identity"]),
  title: z.string().trim().min(2).max(160),
  issuer: z.string().trim().min(2).max(160),
  registrationNumber: z.string().trim().max(80).optional(),
  issuedYear: z.coerce.number().int().min(1950).max(new Date().getFullYear()).optional(),
});

export async function addCredential(fd: FormData) {
  const viewer = await requireViewer();
  const expert = await myExpert(viewer.id);
  enforceRateLimit(`expert:credential:${viewer.id}`, 20, 60 * 60_000);
  const data = CredentialSchema.parse({
    type: fd.get("type"),
    title: fd.get("title"),
    issuer: fd.get("issuer"),
    registrationNumber: fd.get("registrationNumber") || undefined,
    issuedYear: fd.get("issuedYear") || undefined,
  });
  let documentAssetId: string | null = null;
  const file = fd.get("document");
  if (file instanceof File && file.size > 0) {
    const stored = await storeMedia(viewer.id, file);
    const asset = await prisma.mediaAsset.create({ data: { userId: viewer.id, kind: "CREDENTIAL_DOCUMENT", storagePath: stored.storagePath, adapter: stored.adapter, mimeType: file.type.split(";")[0], byteSize: file.size } });
    documentAssetId = asset.id;
  }
  await prisma.expertCredential.create({ data: { ...data, expertId: expert.id, documentAssetId } });
  revalidatePath("/pro/profile");
}

export async function removeCredential(id: string) {
  const viewer = await requireViewer();
  const expert = await myExpert(viewer.id);
  const cred = await prisma.expertCredential.findUnique({ where: { id } });
  if (!cred || cred.expertId !== expert.id) throw new Error("Not found.");
  if (cred.status === "ACCEPTED" && expert.status === "VERIFIED") throw new Error("Accepted credentials of a verified profile can only be removed by contacting support.");
  await prisma.expertCredential.delete({ where: { id } });
  revalidatePath("/pro/profile");
}

/** Submitting for review. Verification is a staff decision — never a purchase, and never automatic. */
export async function submitForVerification() {
  const viewer = await requireViewer();
  const expert = await myExpert(viewer.id);
  if (!["DRAFT", "REJECTED"].includes(expert.status)) throw new Error("Your profile is already under review or verified.");
  const creds = await prisma.expertCredential.count({ where: { expertId: expert.id } });
  if (creds === 0) throw new Error("Add at least one credential before submitting.");
  if (expert.kind === "REGULATED_CLINICAL") {
    const reg = await prisma.expertCredential.count({ where: { expertId: expert.id, type: { in: ["registration", "license"] } } });
    if (reg === 0) throw new Error("Regulated professionals must add a registration or licence with its number.");
  }
  await prisma.expertProfile.update({ where: { id: expert.id }, data: { status: "SUBMITTED", statusReason: null } });
  await audit(viewer.id, "expert.submitted", "ExpertProfile", expert.id);
  revalidatePath("/pro");
  revalidatePath("/pro/profile");
}

const ServiceSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().min(10).max(1500),
  format: z.enum(["VIDEO", "IN_PERSON", "PHONE"]),
  durationMin: z.coerce.number().int().min(15).max(240),
  priceRupees: z.coerce.number().min(0).max(100000),
  bufferMin: z.coerce.number().int().min(0).max(60).default(10),
  isClinical: z.boolean(),
});

export async function saveService(fd: FormData) {
  const viewer = await requireViewer();
  const expert = await myExpert(viewer.id);
  const data = ServiceSchema.parse({
    id: fd.get("id") || undefined,
    title: fd.get("title"),
    description: fd.get("description"),
    format: fd.get("format"),
    durationMin: fd.get("durationMin"),
    priceRupees: fd.get("priceRupees"),
    bufferMin: fd.get("bufferMin") || 10,
    isClinical: fd.get("isClinical") === "on",
  });
  // Only regulated clinicians may offer clinical services; and every service by a regulated clinician is treated as clinical for commission purposes.
  const isClinical = expert.kind === "REGULATED_CLINICAL";
  const row = { title: data.title, description: data.description, format: data.format, durationMin: data.durationMin, pricePaise: Math.round(data.priceRupees * 100), bufferMin: data.bufferMin, isClinical };
  if (data.id) {
    const s = await prisma.expertService.findUnique({ where: { id: data.id } });
    if (!s || s.expertId !== expert.id) throw new Error("Not found.");
    await prisma.expertService.update({ where: { id: s.id }, data: row });
  } else {
    await prisma.expertService.create({ data: { ...row, expertId: expert.id } });
  }
  revalidatePath("/pro/services");
  revalidatePath(`/experts/${expert.slug}`);
}

export async function toggleService(id: string) {
  const viewer = await requireViewer();
  const expert = await myExpert(viewer.id);
  const s = await prisma.expertService.findUnique({ where: { id } });
  if (!s || s.expertId !== expert.id) throw new Error("Not found.");
  await prisma.expertService.update({ where: { id }, data: { active: !s.active } });
  revalidatePath("/pro/services");
}

const RulesSchema = z.array(z.object({ weekday: z.number().int().min(0).max(6), startMin: z.number().int().min(0).max(1439), endMin: z.number().int().min(1).max(1440) })).max(42);

export async function saveAvailability(rulesJson: string) {
  const viewer = await requireViewer();
  const expert = await myExpert(viewer.id);
  const rules = RulesSchema.parse(JSON.parse(rulesJson)).filter((r) => r.endMin > r.startMin);
  await prisma.$transaction([prisma.availabilityRule.deleteMany({ where: { expertId: expert.id } }), prisma.availabilityRule.createMany({ data: rules.map((r) => ({ ...r, expertId: expert.id })) })]);
  revalidatePath("/pro/availability");
  revalidatePath(`/experts/${expert.slug}`);
}

export async function toggleFollowExpert(expertId: string) {
  const viewer = await requireViewer();
  enforceRateLimit(`follow:${viewer.id}`, 120, 60 * 60_000);
  const expert = await prisma.expertProfile.findUnique({ where: { id: expertId } });
  if (!expert || expert.status !== "VERIFIED") throw new Error("Not found.");
  const key = { followerId_targetType_targetId: { followerId: viewer.id, targetType: "EXPERT" as const, targetId: expertId } };
  const existing = await prisma.follow.findUnique({ where: key });
  if (existing) await prisma.follow.delete({ where: { id: existing.id } });
  else await prisma.follow.create({ data: { followerId: viewer.id, targetType: "EXPERT", targetId: expertId, expertId } });
  revalidatePath(`/experts/${expert.slug}`);
  return { following: !existing };
}

// ---------------------------------------------------------------------------
// Booking flow
// ---------------------------------------------------------------------------

const BookSchema = z.object({ serviceId: z.string().min(1), startsAt: z.string().datetime(), note: z.string().trim().max(2000).optional(), followUpConsent: z.boolean().default(false), couponCode: z.string().trim().max(40).optional() });

export async function requestBooking(input: unknown): Promise<{ ok: true; next: string } | { ok: false; error: string }> {
  const viewer = await requireViewer();
  enforceRateLimit(`booking:${viewer.id}`, 20, 60 * 60_000);
  const data = BookSchema.parse(input);
  try {
    const booking = await createBookingHold({ clientId: viewer.id, serviceId: data.serviceId, startsAt: new Date(data.startsAt), note: data.note, followUpConsent: data.followUpConsent });
    const service = await prisma.expertService.findUniqueOrThrow({ where: { id: data.serviceId } });
    const payment = await createPayment({
      userId: viewer.id,
      purpose: "BOOKING",
      refId: booking.id,
      listPricePaise: booking.pricePaise,
      payeeExpertId: booking.expertId,
      commissionScope: service.isClinical ? "SERVICE_CLINICAL" : "SERVICE_WELLBEING",
      couponCode: data.couponCode || null,
      idempotencyKey: `booking:${booking.id}`,
    });
    if (payment.amountPaise === 0) {
      await markPaymentPaid(payment.id, null);
      return { ok: true, next: `/bookings/${booking.id}?confirmed=1` };
    }
    if (payment.provider === "upi") {
      // Paying from a UPI app and copying the reference takes longer than a card checkout.
      await prisma.booking.updateMany({ where: { id: booking.id, status: "PENDING_PAYMENT" }, data: { holdExpiresAt: new Date(Date.now() + 30 * 60_000) } });
    }
    return { ok: true, next: `/checkout/${payment.id}` };
  } catch (e) {
    if (e instanceof BookingError || e instanceof PaymentError) return { ok: false, error: e.message };
    throw e;
  }
}

/** Test-mode confirmation. Refuses to run for live-provider payments; idempotent. */
export async function confirmTestPayment(paymentId: string) {
  const viewer = await requireViewer();
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment || payment.userId !== viewer.id) throw new Error("Payment not found.");
  if (payment.provider !== "test") throw new Error("This payment must be completed with the payment provider.");
  await markPaymentPaid(payment.id, `test_${payment.id}`);
  const next = payment.purpose === "BOOKING" ? `/bookings/${payment.refId}?confirmed=1` : payment.purpose === "SUBSCRIPTION" ? "/membership?activated=1" : payment.purpose === "COURSE" ? `/academy/my?enrolled=1` : `/experiences/registered?r=${payment.refId}`;
  redirect(next);
}

export async function cancelMyBooking(bookingId: string, reason: string, asExpert = false) {
  const viewer = await requireViewer();
  try {
    const res = await cancelBooking(bookingId, { userId: viewer.id, asExpert }, reason || "No reason given");
    revalidatePath("/bookings");
    revalidatePath("/pro/bookings");
    return { ok: true as const, refunded: res.refunded };
  } catch (e) {
    if (e instanceof BookingError || e instanceof PaymentError) return { ok: false as const, error: e.message };
    throw e;
  }
}

export async function rescheduleMyBooking(bookingId: string, startsAt: string) {
  const viewer = await requireViewer();
  try {
    const next = await rescheduleBooking(bookingId, viewer.id, new Date(z.string().datetime().parse(startsAt)));
    revalidatePath("/bookings");
    return { ok: true as const, id: next.id };
  } catch (e) {
    if (e instanceof BookingError) return { ok: false as const, error: e.message };
    throw e;
  }
}

export async function closeBooking(bookingId: string, outcome: "COMPLETED" | "NO_SHOW") {
  const viewer = await requireViewer();
  await completeBooking(bookingId, viewer.id, outcome);
  revalidatePath("/pro/bookings");
}

const ReviewSchema = z.object({ bookingId: z.string(), rating: z.coerce.number().int().min(1).max(5), body: z.string().trim().max(2000).optional() });

/** Only the client of a COMPLETED booking can review it, once. */
export async function submitReview(fd: FormData) {
  const viewer = await requireViewer();
  const data = ReviewSchema.parse({ bookingId: fd.get("bookingId"), rating: fd.get("rating"), body: fd.get("body") || undefined });
  const booking = await prisma.booking.findUnique({ where: { id: data.bookingId }, include: { review: true, expert: true } });
  if (!booking || booking.clientId !== viewer.id) throw new Error("Booking not found.");
  if (booking.status !== "COMPLETED") throw new Error("You can review a consultation after it has taken place.");
  if (booking.review) throw new Error("You've already reviewed this consultation.");
  await prisma.review.create({ data: { bookingId: booking.id, expertId: booking.expertId, authorId: viewer.id, rating: data.rating, body: data.body } });
  revalidatePath(`/experts/${booking.expert.slug}`);
  revalidatePath(`/bookings/${booking.id}`);
}

export async function sendConsultationMessage(bookingId: string, body: string) {
  const viewer = await requireViewer();
  enforceRateLimit(`consult-msg:${viewer.id}`, 60, 60 * 60_000);
  const text = z.string().trim().min(1).max(2000).parse(body);
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { expert: true } });
  if (!booking) throw new Error("Not found.");
  const isClient = booking.clientId === viewer.id;
  const isExpert = booking.expert.userId === viewer.id;
  if (!isClient && !isExpert) throw new Error("Not found.");
  // Experts may message after the session only where the client consented to follow-up.
  if (isExpert && ["COMPLETED", "NO_SHOW"].includes(booking.status) && !booking.followUpConsent) throw new Error("This client hasn't consented to follow-up messages.");
  await prisma.consultationMessage.create({ data: { bookingId, senderId: viewer.id, body: text } });
  await prisma.notification.create({ data: { userId: isClient ? booking.expert.userId : booking.clientId, kind: "message", title: "New message about a consultation", href: isClient ? "/pro/bookings" : `/bookings/${bookingId}` } });
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath(`/pro/bookings/${bookingId}`);
}
