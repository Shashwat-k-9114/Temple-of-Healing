import { NextResponse } from "next/server";
import { z } from "zod";
import { getViewer } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { providerFor } from "@/lib/commerce/providers";
import { markPaymentPaid } from "@/lib/commerce/payments";

const Body = z.object({ paymentId: z.string(), razorpay_order_id: z.string(), razorpay_payment_id: z.string(), razorpay_signature: z.string() });

export async function POST(req: Request) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const p = await prisma.payment.findUnique({ where: { id: body.data.paymentId } });
  if (!p || p.userId !== viewer.id || p.provider !== "razorpay" || p.providerOrderId !== body.data.razorpay_order_id) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const ok = providerFor(true).verifyCheckoutSignature({ orderId: body.data.razorpay_order_id, paymentId: body.data.razorpay_payment_id, signature: body.data.razorpay_signature });
  if (!ok) return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  await markPaymentPaid(p.id, body.data.razorpay_payment_id);
  const next = p.purpose === "BOOKING" ? `/bookings/${p.refId}?confirmed=1` : p.purpose === "SUBSCRIPTION" ? "/membership?activated=1" : "/you";
  return NextResponse.json({ next });
}
