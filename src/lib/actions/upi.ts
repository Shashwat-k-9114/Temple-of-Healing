"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { audit, requirePermission, requireViewer } from "@/lib/authz";
import { checkRateLimit } from "@/lib/rate-limit";
import { getSetting } from "@/lib/platform/flags";
import { markPaymentPaid, PaymentError } from "@/lib/commerce/payments";
import { normaliseUtr, upiReference } from "@/lib/commerce/upi";

export type UpiActionState = { ok: boolean; error?: string; message?: string } | null;

/**
 * The payer tells us the 12-digit UPI transaction reference their app showed.
 * This does NOT mark anything paid: it puts the payment in the finance
 * verification queue and keeps any booking reserved while that happens.
 */
export async function submitUpiReference(paymentId: string, _prev: UpiActionState, fd: FormData): Promise<UpiActionState> {
  const viewer = await requireViewer();
  const limit = checkRateLimit(`upi-utr:${viewer.id}`, 6, 10 * 60_000);
  if (!limit.allowed) return { ok: false, error: "Too many attempts. Please wait a few minutes and try again." };

  const utr = normaliseUtr(String(fd.get("utr") ?? ""));
  if (!utr) return { ok: false, error: "Enter the 12-digit UPI transaction ID (UTR / reference number) exactly as your UPI app shows it." };

  const holdHours = await getSetting("upi_verification_hold_hours");
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Payment" WHERE id = ${paymentId} FOR UPDATE`;
      const payment = await tx.payment.findUnique({ where: { id: paymentId } });
      if (!payment || payment.userId !== viewer.id) throw new PaymentError("Payment not found.");
      if (payment.provider !== "upi") throw new PaymentError("This payment isn't a UPI payment.");
      if (payment.status === "AWAITING_VERIFICATION") throw new PaymentError("We already have a reference for this payment and are checking it.");
      if (payment.status !== "CREATED") throw new PaymentError(`This payment is ${payment.status.toLowerCase()}.`);

      await tx.payment.update({ where: { id: payment.id }, data: { status: "AWAITING_VERIFICATION", upiUtr: utr, utrSubmittedAt: new Date() } });
      if (payment.purpose === "BOOKING") {
        // Keep the time reserved while a person checks the bank statement.
        await tx.booking.updateMany({
          where: { id: payment.refId, status: "PENDING_PAYMENT" },
          data: { holdExpiresAt: new Date(Date.now() + holdHours * 3_600_000) },
        });
      }
      await tx.notification.create({
        data: { userId: viewer.id, kind: "payment", title: "We're checking your UPI payment", body: `Reference ${upiReference(payment.id)} · UTR ${utr}. You'll hear from us once it's matched.`, href: `/checkout/${payment.id}` },
      });
    });
  } catch (e) {
    if (e instanceof PaymentError) return { ok: false, error: e.message };
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { ok: false, error: "That transaction reference has already been used for another order. Check the number, or contact support." };
    }
    throw e;
  }
  await audit(viewer.id, "payment.upi_reference_submitted", "Payment", paymentId, { utrLast4: utr.slice(-4) });
  revalidatePath(`/checkout/${paymentId}`);
  revalidatePath("/admin/finance/upi");
  return { ok: true, message: "Thank you — we're matching your payment with our bank statement." };
}

/** Finance: the money is in the bank statement — fulfil the purchase. */
export async function confirmUpiPayment(fd: FormData) {
  const viewer = await requirePermission("finance.verify_payments");
  const paymentId = String(fd.get("paymentId") ?? "");
  const note = String(fd.get("note") ?? "").trim().slice(0, 300) || null;
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment || payment.provider !== "upi") throw new Error("Payment not found.");
  if (payment.userId === viewer.id) throw new Error("You can't verify your own payment. Ask another finance team member.");
  if (payment.status !== "AWAITING_VERIFICATION" || !payment.upiUtr) throw new Error("This payment isn't waiting for verification.");

  try {
    await markPaymentPaid(payment.id, `upi_${payment.upiUtr}`);
  } catch (e) {
    if (e instanceof PaymentError) {
      throw new Error(`${e.message} The money arrived but the purchase can't be fulfilled — reject this payment and refund it to the payer.`);
    }
    throw e;
  }
  await prisma.payment.update({ where: { id: payment.id }, data: { verifiedById: viewer.id, verifiedAt: new Date(), verificationNote: note } });
  await prisma.notification.create({ data: { userId: payment.userId, kind: "payment", title: "Your UPI payment is confirmed", href: payment.purpose === "BOOKING" ? `/bookings/${payment.refId}` : `/receipts/${payment.id}` } });
  await audit(viewer.id, "payment.upi_confirmed", "Payment", payment.id, { utrLast4: payment.upiUtr.slice(-4), amountPaise: payment.amountPaise });
  revalidatePath("/admin/finance/upi");
  revalidatePath("/admin/finance");
}

/** Finance: no matching credit (or it can't be fulfilled) — release what was held and tell the payer why. */
export async function rejectUpiPayment(fd: FormData) {
  const viewer = await requirePermission("finance.verify_payments");
  const paymentId = String(fd.get("paymentId") ?? "");
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 300);
  if (reason.length < 5) throw new Error("Give the payer a short reason.");
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment || payment.provider !== "upi") throw new Error("Payment not found.");
  if (payment.userId === viewer.id) throw new Error("You can't review your own payment.");
  if (payment.status !== "AWAITING_VERIFICATION" && payment.status !== "CREATED") throw new Error("Only unverified payments can be rejected.");

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({ where: { id: payment.id }, data: { status: "FAILED", verifiedById: viewer.id, verifiedAt: new Date(), verificationNote: reason } });
    if (payment.purpose === "BOOKING") {
      await tx.booking.updateMany({ where: { id: payment.refId, status: "PENDING_PAYMENT" }, data: { status: "EXPIRED" } });
    }
    if (payment.purpose === "EVENT") {
      await tx.eventRegistration.updateMany({ where: { id: payment.refId, status: "PENDING_PAYMENT" }, data: { status: "CANCELLED" } });
    }
    await tx.notification.create({
      data: { userId: payment.userId, kind: "payment", title: "We couldn't confirm your UPI payment", body: `${reason} If money left your account, reply via Support with your UTR and we'll sort it out.`, href: "/support" },
    });
  });
  await audit(viewer.id, "payment.upi_rejected", "Payment", payment.id, { reason });
  revalidatePath("/admin/finance/upi");
}

/** Finance: record that a direct-UPI refund has actually been sent back to the payer. */
export async function markUpiRefundSent(fd: FormData) {
  const viewer = await requirePermission("finance.refund");
  const refundId = String(fd.get("refundId") ?? "");
  const reference = normaliseUtr(String(fd.get("reference") ?? ""));
  if (!reference) throw new Error("Enter the 12-digit UTR of the refund you sent.");
  const refund = await prisma.refund.findUnique({ where: { id: refundId }, include: { payment: true } });
  if (!refund || refund.payment.provider !== "upi" || refund.status !== "pending") throw new Error("Refund not found.");
  await prisma.refund.update({ where: { id: refund.id }, data: { status: "processed", manualSettledAt: new Date(), manualSettledBy: viewer.id, manualReference: reference } });
  await prisma.notification.create({ data: { userId: refund.payment.userId, kind: "payment", title: "Your refund has been sent", body: `UPI reference ${reference}.`, href: `/receipts/${refund.paymentId}` } });
  await audit(viewer.id, "refund.upi_sent", "Refund", refund.id, { amountPaise: refund.amountPaise });
  revalidatePath("/admin/finance/upi");
}
