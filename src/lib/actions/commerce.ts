"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireViewer } from "@/lib/authz";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createPayment, markPaymentPaid, PaymentError } from "@/lib/commerce/payments";

export async function subscribeToPlan(planCode: string, couponCode?: string) {
  const viewer = await requireViewer();
  enforceRateLimit(`subscribe:${viewer.id}`, 10, 60 * 60_000);
  const plan = await prisma.plan.findUnique({ where: { code: z.string().max(40).parse(planCode) } });
  if (!plan || !plan.active) throw new Error("Plan not available.");
  if (plan.audience === "PROFESSIONAL" && !(await prisma.expertProfile.findUnique({ where: { userId: viewer.id } }))) throw new Error("Professional plans are for registered experts.");
  if (plan.pricePaise === 0) {
    await prisma.subscription.updateMany({ where: { userId: viewer.id, status: { in: ["ACTIVE", "TRIALING"] }, plan: { audience: plan.audience } }, data: { cancelAtPeriodEnd: true } });
    if (plan.audience === "PROFESSIONAL") await prisma.expertProfile.updateMany({ where: { userId: viewer.id }, data: { planCode: plan.code } });
    revalidatePath(plan.audience === "PROFESSIONAL" ? "/pro/plan" : "/membership");
    return;
  }
  const month = new Date().toISOString().slice(0, 7);
  let payment;
  try {
    payment = await createPayment({ userId: viewer.id, purpose: "SUBSCRIPTION", refId: plan.code, listPricePaise: plan.pricePaise, couponCode: couponCode || null, idempotencyKey: `sub:${viewer.id}:${plan.code}:${month}:${couponCode ?? ""}` });
  } catch (e) {
    if (e instanceof PaymentError) throw new Error(e.message);
    throw e;
  }
  if (payment.status === "PAID") redirect(plan.audience === "PROFESSIONAL" ? "/pro/plan" : "/membership");
  if (payment.amountPaise === 0) {
    await markPaymentPaid(payment.id, null);
    redirect("/membership?activated=1");
  }
  redirect(`/checkout/${payment.id}`);
}

/** Cancels at period end — access continues until then; no partial refunds by default. */
export async function cancelSubscription(subscriptionId: string) {
  const viewer = await requireViewer();
  await prisma.subscription.updateMany({ where: { id: subscriptionId, userId: viewer.id }, data: { cancelAtPeriodEnd: true } });
  revalidatePath("/membership");
  revalidatePath("/pro/plan");
}

const TicketSchema = z.object({ subject: z.string().trim().min(3).max(160), body: z.string().trim().min(10).max(5000), category: z.enum(["general", "account", "billing", "booking", "expert", "safety", "technical"]).default("general"), email: z.string().email().optional() });

export async function createSupportTicket(fd: FormData) {
  const viewer = await requireViewer();
  enforceRateLimit(`ticket:${viewer.id}`, 10, 24 * 60 * 60_000);
  const data = TicketSchema.parse({ subject: fd.get("subject"), body: fd.get("body"), category: fd.get("category") || "general" });
  await prisma.supportTicket.create({ data: { ...data, userId: viewer.id, email: viewer.email } });
  revalidatePath("/support");
  revalidatePath("/pro/support");
  return { ok: true };
}
