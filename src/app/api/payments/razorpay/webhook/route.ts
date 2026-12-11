import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyRazorpayWebhook } from "@/lib/commerce/providers";
import { markPaymentPaid } from "@/lib/commerce/payments";

/**
 * Razorpay webhook (payment.captured / order.paid). Signature-verified with
 * RAZORPAY_WEBHOOK_SECRET; idempotent because markPaymentPaid is. Responds 200
 * to unknown events so the provider doesn't retry them forever.
 */
export async function POST(req: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  const raw = await req.text();
  if (!verifyRazorpayWebhook(raw, req.headers.get("x-razorpay-signature") ?? "", secret)) return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  const event = JSON.parse(raw) as { event: string; payload?: { payment?: { entity?: { id: string; order_id: string } } } };
  if (event.event === "payment.captured" || event.event === "order.paid") {
    const entity = event.payload?.payment?.entity;
    if (entity?.order_id) {
      const p = await prisma.payment.findUnique({ where: { providerOrderId: entity.order_id } });
      if (p && p.status === "CREATED") await markPaymentPaid(p.id, entity.id);
    }
  }
  return NextResponse.json({ received: true });
}
