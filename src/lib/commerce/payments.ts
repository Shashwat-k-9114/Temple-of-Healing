import { randomBytes } from "node:crypto";
import type { Prisma, PaymentPurpose, CommissionScope } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { marketplaceSplit, platformSaleSplit, proportionalRefund, applyCoupon, type Split } from "@/lib/commerce/pricing";
import { providerFor, razorpayConfigured, RazorpayProvider, TestPaymentProvider, UpiDirectProvider, type PaymentProvider } from "@/lib/commerce/providers";
import { upiConfigured } from "@/lib/commerce/upi";
import { isEnabled } from "@/lib/platform/flags";

type Tx = Prisma.TransactionClient;

export class PaymentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentError";
  }
}

async function activeTax(tx: Tx) {
  const t = await tx.taxSetting.findFirst({ where: { active: true }, orderBy: { name: "asc" } });
  return t ? { rateBps: t.rateBps, inclusive: t.inclusive, active: t.active } : null;
}

async function commissionFor(tx: Tx, scope: CommissionScope) {
  const rule = await tx.commissionRule.findUnique({ where: { scope } });
  if (!rule) return null;
  if (scope === "SERVICE_CLINICAL" && rule.percentBps > 0 && !(await isEnabled("clinical_percentage_commission"))) {
    // Regulated healthcare: percentage commission stays off unless explicitly approved; fixed software fee only.
    return { percentBps: 0, fixedFeePaise: rule.fixedFeePaise, enabled: rule.enabled };
  }
  return { percentBps: rule.percentBps, fixedFeePaise: rule.fixedFeePaise, enabled: rule.enabled };
}

export interface CreatePaymentInput {
  userId: string;
  purpose: PaymentPurpose;
  refId: string;
  listPricePaise: number;
  payeeExpertId?: string | null;
  commissionScope?: CommissionScope | null;
  couponCode?: string | null;
  idempotencyKey: string;
}

/**
 * Razorpay when live payments are approved and configured; otherwise direct
 * UPI when that is approved and configured (and, for sales made on behalf of
 * an expert, separately approved); otherwise the test provider.
 */
export async function chooseProvider(onBehalfOfExpert: boolean): Promise<PaymentProvider> {
  if ((await isEnabled("payments_live")) && razorpayConfigured()) {
    return new RazorpayProvider(process.env.RAZORPAY_KEY_ID!, process.env.RAZORPAY_KEY_SECRET!);
  }
  if ((await isEnabled("payments_upi_direct")) && upiConfigured() && (!onBehalfOfExpert || (await isEnabled("upi_direct_marketplace")))) {
    return new UpiDirectProvider();
  }
  return new TestPaymentProvider();
}

/**
 * Creates (or returns the existing) payment for an idempotency key. Calling
 * this twice with the same key never creates two payments or two orders.
 */
export async function createPayment(input: CreatePaymentInput) {
  const existing = await prisma.payment.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) {
    if (existing.userId !== input.userId) throw new PaymentError("Idempotency key conflict.");
    return existing;
  }

  const provider = await chooseProvider(Boolean(input.payeeExpertId));

  const payment = await prisma.$transaction(async (tx) => {
    let discount = 0;
    let couponCode: string | null = null;
    if (input.couponCode) {
      const coupon = await tx.coupon.findUnique({ where: { code: input.couponCode.trim().toUpperCase() } });
      const valid =
        coupon &&
        coupon.active &&
        (!coupon.expiresAt || coupon.expiresAt > new Date()) &&
        (coupon.maxRedemptions == null || coupon.redemptions < coupon.maxRedemptions);
      if (!valid) throw new PaymentError("That code isn't valid.");
      discount = applyCoupon(input.listPricePaise, coupon);
      couponCode = coupon.code;
    }
    const amount = input.listPricePaise - discount;
    const tax = await activeTax(tx);
    const split: Split = input.payeeExpertId
      ? marketplaceSplit(amount, input.commissionScope ? await commissionFor(tx, input.commissionScope) : null, tax)
      : platformSaleSplit(amount, tax);

    return tx.payment.create({
      data: {
        userId: input.userId,
        purpose: input.purpose,
        refId: input.refId,
        amountPaise: amount,
        discountPaise: discount,
        taxPaise: split.taxPaise,
        platformFeePaise: split.platformFeePaise,
        payeeExpertId: input.payeeExpertId ?? null,
        provider: provider.name,
        idempotencyKey: input.idempotencyKey,
        couponCode,
      },
    });
  });

  if (payment.amountPaise > 0) {
    const order = await provider.createOrder({ amountPaise: payment.amountPaise, currency: payment.currency, receipt: payment.id });
    return prisma.payment.update({ where: { id: payment.id }, data: { providerOrderId: order.providerOrderId } });
  }
  return payment;
}

async function nextInvoiceNumber(tx: Tx): Promise<string> {
  const year = new Date().getFullYear();
  const id = `TOH-${year}`;
  const row = await tx.invoiceCounter.upsert({ where: { id }, create: { id, value: 1 }, update: { value: { increment: 1 } } });
  return `${id}-${String(row.value).padStart(6, "0")}`;
}

function splitOf(p: { amountPaise: number; taxPaise: number; platformFeePaise: number; payeeExpertId: string | null }): Split {
  return {
    amountPaise: p.amountPaise,
    taxPaise: p.taxPaise,
    platformFeePaise: p.platformFeePaise,
    expertPayablePaise: p.amountPaise - p.taxPaise - p.platformFeePaise,
  };
}

async function postLedger(tx: Tx, paymentId: string, split: Split, expertId: string | null, sign: 1 | -1, memo: string) {
  const rows = [
    { account: "customer_cash", amountPaise: sign * split.amountPaise },
    { account: "tax_payable", amountPaise: -sign * split.taxPaise },
    { account: "platform_revenue", amountPaise: -sign * split.platformFeePaise },
  ];
  if (split.expertPayablePaise !== 0) {
    rows.push({ account: expertId ? `expert_payable:${expertId}` : "platform_revenue", amountPaise: -sign * split.expertPayablePaise });
  }
  const sum = rows.reduce((a, r) => a + r.amountPaise, 0);
  if (sum !== 0) throw new PaymentError("Ledger posting does not balance.");
  await tx.ledgerEntry.createMany({ data: rows.filter((r) => r.amountPaise !== 0).map((r) => ({ ...r, paymentId, memo })) });
}

/**
 * Marks a payment paid and fulfils it, exactly once. Concurrent or repeated
 * calls (double-clicks, webhook retries, a webhook racing the redirect) are
 * safe: the row is locked, and a payment that is already PAID is returned
 * unchanged without a second ledger posting or a second fulfilment.
 */
export async function markPaymentPaid(paymentId: string, providerPaymentId: string | null) {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ status: string }[]>`SELECT status FROM "Payment" WHERE id = ${paymentId} FOR UPDATE`;
    if (locked.length === 0) throw new PaymentError("Payment not found.");
    const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    if (payment.status === "PAID") return { payment, alreadyPaid: true };
    if (payment.status !== "CREATED" && payment.status !== "AWAITING_VERIFICATION") throw new PaymentError(`Payment is ${payment.status.toLowerCase().replace("_", " ")}.`);

    const invoiceNumber = await nextInvoiceNumber(tx);
    const updated = await tx.payment.update({
      where: { id: paymentId },
      data: { status: "PAID", paidAt: new Date(), providerPaymentId, invoiceNumber },
    });
    if (payment.couponCode) await tx.coupon.update({ where: { code: payment.couponCode }, data: { redemptions: { increment: 1 } } });
    await postLedger(tx, paymentId, splitOf(payment), payment.payeeExpertId, 1, `${payment.purpose} ${payment.refId}`);
    await fulfil(tx, updated);
    return { payment: updated, alreadyPaid: false };
  });
}

async function fulfil(tx: Tx, payment: { id: string; userId: string; purpose: PaymentPurpose; refId: string }) {
  switch (payment.purpose) {
    case "BOOKING": {
      const booking = await tx.booking.findUniqueOrThrow({ where: { id: payment.refId } });
      if (booking.clientId !== payment.userId) throw new PaymentError("Booking does not belong to payer.");
      if (booking.status !== "PENDING_PAYMENT") throw new PaymentError("This booking hold has expired. Nothing was charged in test mode.");
      await tx.booking.update({
        where: { id: booking.id },
        data: { status: "CONFIRMED", holdExpiresAt: null, meetingRoom: booking.meetingRoom ?? randomBytes(18).toString("base64url") },
      });
      await tx.notification.create({
        data: { userId: booking.clientId, kind: "booking", title: "Your consultation is confirmed", href: `/bookings/${booking.id}` },
      });
      const expert = await tx.expertProfile.findUniqueOrThrow({ where: { id: booking.expertId }, select: { userId: true } });
      await tx.notification.create({
        data: { userId: expert.userId, kind: "booking", title: "New confirmed booking", href: `/pro/bookings` },
      });
      return;
    }
    case "SUBSCRIPTION": {
      const plan = await tx.plan.findUniqueOrThrow({ where: { code: payment.refId } });
      const now = new Date();
      const end = new Date(now);
      if (plan.interval === "year") end.setFullYear(end.getFullYear() + 1);
      else end.setMonth(end.getMonth() + 1);
      await tx.subscription.updateMany({
        where: { userId: payment.userId, status: { in: ["ACTIVE", "TRIALING"] }, plan: { audience: plan.audience } },
        data: { status: "CANCELLED" },
      });
      await tx.subscription.create({
        data: { userId: payment.userId, planId: plan.id, status: "ACTIVE", currentPeriodEnd: end, providerRef: payment.id },
      });
      if (plan.audience === "PROFESSIONAL") {
        await tx.expertProfile.updateMany({ where: { userId: payment.userId }, data: { planCode: plan.code } });
      }
      return;
    }
    case "COURSE": {
      await tx.courseEnrollment.upsert({
        where: { courseId_userId: { courseId: payment.refId, userId: payment.userId } },
        create: { courseId: payment.refId, userId: payment.userId, paymentId: payment.id },
        update: { paymentId: payment.id },
      });
      return;
    }
    case "EVENT": {
      const reg = await tx.eventRegistration.findUniqueOrThrow({ where: { id: payment.refId } });
      if (reg.userId !== payment.userId) throw new PaymentError("Registration does not belong to payer.");
      await tx.eventRegistration.update({ where: { id: reg.id }, data: { status: "CONFIRMED", paymentId: payment.id } });
      return;
    }
  }
}

/** Idempotent refund (per idempotency key) with proportional ledger reversal. */
export async function refundPayment(params: { paymentId: string; amountPaise?: number; reason: string; idempotencyKey: string; approvedBy: string | null }) {
  const prior = await prisma.refund.findUnique({ where: { idempotencyKey: params.idempotencyKey } });
  if (prior) return prior;

  const payment = await prisma.payment.findUniqueOrThrow({ where: { id: params.paymentId }, include: { refunds: true } });
  if (payment.status !== "PAID" && payment.status !== "PARTIALLY_REFUNDED") throw new PaymentError("Only paid payments can be refunded.");
  const alreadyRefunded = payment.refunds.reduce((a, r) => a + r.amountPaise, 0);
  const remaining = payment.amountPaise - alreadyRefunded;
  const amount = params.amountPaise ?? remaining;
  if (amount <= 0 || amount > remaining) throw new PaymentError("Refund exceeds the refundable amount.");

  const provider = providerFor(payment.provider === "razorpay");
  if (payment.provider === "razorpay") {
    if (!payment.providerPaymentId) throw new PaymentError("Missing provider payment reference.");
    const res = await provider.refund({ providerPaymentId: payment.providerPaymentId, amountPaise: amount });
    if (!res.ok) throw new PaymentError("The payment provider rejected the refund.");
  }

  return prisma.$transaction(async (tx) => {
    const refund = await tx.refund.create({
      data: {
        paymentId: payment.id,
        amountPaise: amount,
        reason: params.reason,
        approvedBy: params.approvedBy,
        idempotencyKey: params.idempotencyKey,
        // Direct-UPI money has to be sent back by a person; it stays "pending" until they record it.
        status: payment.provider === "upi" ? "pending" : "processed",
      },
    });
    const part = proportionalRefund(splitOf(payment), amount);
    await postLedger(tx, payment.id, part, payment.payeeExpertId, -1, `refund ${refund.id}`);
    await tx.payment.update({
      where: { id: payment.id },
      data: { status: amount === remaining ? "REFUNDED" : "PARTIALLY_REFUNDED" },
    });
    if (payment.purpose === "BOOKING" && amount === remaining) {
      await tx.booking.updateMany({ where: { id: payment.refId, status: { in: ["CONFIRMED", "CANCELLED"] } }, data: { status: "REFUNDED" } });
    }
    return refund;
  });
}

export async function ledgerBalance(account: string): Promise<number> {
  const agg = await prisma.ledgerEntry.aggregate({ where: { account }, _sum: { amountPaise: true } });
  return agg._sum.amountPaise ?? 0;
}
