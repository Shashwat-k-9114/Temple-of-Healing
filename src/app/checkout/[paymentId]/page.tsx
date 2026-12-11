import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { formatINR } from "@/lib/commerce/money";
import { confirmTestPayment } from "@/lib/actions/experts";
import { Container, Notice } from "@/components/ui/kit";
import { RazorpayCheckout } from "./razorpay-checkout";
import { UpiCheckout } from "./upi-checkout";
import QRCode from "qrcode";
import { upiPayee, upiPayUri, upiReference } from "@/lib/commerce/upi";

export const metadata: Metadata = { title: "Checkout" };
export const dynamic = "force-dynamic";

async function describe(p: { purpose: string; refId: string }) {
  switch (p.purpose) {
    case "BOOKING": {
      const b = await prisma.booking.findUnique({ where: { id: p.refId }, include: { service: true, expert: true } });
      return b ? { title: `${b.service.title} with ${b.expert.displayName}`, detail: new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeStyle: "short", timeZone: b.expert.timezone }).format(b.startsAt), holdExpiresAt: b.holdExpiresAt, expired: b.status !== "PENDING_PAYMENT", back: `/experts/${b.expert.slug}` } : null;
    }
    case "SUBSCRIPTION": {
      const plan = await prisma.plan.findUnique({ where: { code: p.refId } });
      return plan ? { title: plan.name, detail: plan.interval === "year" ? "Billed yearly" : "Billed monthly", holdExpiresAt: null, expired: false, back: plan.audience === "PROFESSIONAL" ? "/pro/plan" : "/membership" } : null;
    }
    case "COURSE": {
      const c = await prisma.course.findUnique({ where: { id: p.refId } });
      return c ? { title: c.title, detail: "Course enrolment", holdExpiresAt: null, expired: false, back: `/academy/${c.slug}` } : null;
    }
    case "EVENT": {
      const r = await prisma.eventRegistration.findUnique({ where: { id: p.refId }, include: { event: true } });
      return r ? { title: r.event.title, detail: new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(r.event.startsAt), holdExpiresAt: null, expired: r.status === "CANCELLED", back: `/experiences/${r.event.slug}` } : null;
    }
  }
  return null;
}

export default async function CheckoutPage({ params }: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect(`/sign-in?callbackUrl=/checkout/${paymentId}`);
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment || payment.userId !== viewer.id) notFound();
  const info = await describe(payment);
  if (!info) notFound();
  if (payment.status === "PAID") redirect(payment.purpose === "BOOKING" ? `/bookings/${payment.refId}` : "/you");
  const confirm = confirmTestPayment.bind(null, payment.id);
  const gross = payment.amountPaise + payment.discountPaise;

  return (
    <Container width="text" className="pb-24 pt-10 md:pt-16">
      <p className="t-eyebrow">Checkout</p>
      <h1 className="t-title mt-3">{info.title}</h1>
      <p className="mt-2 text-[var(--atmo-muted)]">{info.detail}</p>

      <dl className="mt-10 divide-y hairline border-y hairline text-[0.98rem]">
        <div className="flex justify-between py-3">
          <dt>Price</dt>
          <dd>{formatINR(gross)}</dd>
        </div>
        {payment.discountPaise > 0 && (
          <div className="flex justify-between py-3">
            <dt>Offer {payment.couponCode}</dt>
            <dd>−{formatINR(payment.discountPaise)}</dd>
          </div>
        )}
        <div className="flex justify-between py-3 font-semibold">
          <dt>Total</dt>
          <dd>{formatINR(payment.amountPaise)}</dd>
        </div>
        {payment.taxPaise > 0 && (
          <div className="flex justify-between py-3 text-sm text-[var(--atmo-muted)]">
            <dt>Includes GST on platform fee</dt>
            <dd>{formatINR(payment.taxPaise)}</dd>
          </div>
        )}
      </dl>

      {payment.provider === "upi" ? (
        <div className="mt-8">
          <UpiSection payment={payment} title={info.title} expired={info.expired} back={info.back} holdExpiresAt={info.holdExpiresAt} />
        </div>
      ) : info.expired ? (
        <div className="mt-8">
          <Notice tone="caution" title="This hold has expired">
            The time was released so others could book it. Nothing was charged.{" "}
            <Link href={info.back} className="underline">
              Choose another time
            </Link>
            .
          </Notice>
        </div>
      ) : payment.provider === "test" ? (
        <div className="mt-8 space-y-5">
          <Notice tone="demo" title="Test mode — no money will move">
            Live payments are switched off on this deployment. Confirming below simulates a successful payment so the rest of the flow can be used and tested.
          </Notice>
          {info.holdExpiresAt && <p className="text-sm text-[var(--atmo-muted)]">This time is held for you until {info.holdExpiresAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST.</p>}
          <form action={confirm}>
            <button type="submit" className="btn btn-primary w-full sm:w-auto">
              Confirm test payment of {formatINR(payment.amountPaise)}
            </button>
          </form>
        </div>
      ) : (
        <div className="mt-8">
          <RazorpayCheckout paymentId={payment.id} orderId={payment.providerOrderId!} amount={payment.amountPaise} keyId={process.env.RAZORPAY_KEY_ID ?? ""} name={info.title} email={viewer.email ?? ""} />
        </div>
      )}
      <p className="mt-10 text-xs leading-relaxed text-[var(--atmo-muted)]">
        Refunds follow our cancellation policy: consultations cancelled more than 24 hours ahead are refunded in full; cancellations by the professional are always refunded. <Link className="underline" href="/terms">Terms</Link>
      </p>
    </Container>
  );
}

async function UpiSection({ payment, title, expired, back, holdExpiresAt }: { payment: { id: string; status: string; amountPaise: number; upiUtr: string | null; verificationNote: string | null }; title: string; expired: boolean; back: string; holdExpiresAt: Date | null }) {
  const reference = upiReference(payment.id);
  if (payment.status === "AWAITING_VERIFICATION") {
    return (
      <Notice tone="info" title="We're checking your payment">
        You told us UTR <span className="tabular-nums">{payment.upiUtr}</span> for reference {reference}. A member of our finance team matches every UPI payment against the bank statement — usually within a few hours, at most one working day. {holdExpiresAt ? "Your time stays reserved meanwhile. " : ""}You&apos;ll get a notification as soon as it&apos;s confirmed.
      </Notice>
    );
  }
  if (payment.status === "FAILED") {
    return (
      <Notice tone="caution" title="We couldn't confirm this UPI payment">
        {payment.verificationNote ?? "No matching credit was found."} If money left your account, <Link href="/support" className="underline">contact support</Link> with your UTR and we&apos;ll put it right.{" "}
        <Link href={back} className="underline">
          Start again
        </Link>
        .
      </Notice>
    );
  }
  if (expired) {
    return (
      <Notice tone="caution" title="This hold has expired">
        The time was released so others could book it. Please don&apos;t pay for this order.{" "}
        <Link href={back} className="underline">
          Choose another time
        </Link>
        .
      </Notice>
    );
  }
  const payee = upiPayee();
  if (!payee) {
    return (
      <Notice tone="caution" title="UPI payments are paused">
        We can&apos;t take UPI payments right now. Please try again later — nothing has been charged.
      </Notice>
    );
  }
  const payUri = upiPayUri({ payee, amountPaise: payment.amountPaise, reference, note: `${reference} ${title}` });
  const qrSvg = await QRCode.toString(payUri, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#151E19", light: "#F3EEE4" } });
  return (
    <>
      {holdExpiresAt && <p className="mb-6 text-sm text-[var(--atmo-muted)]">This time is held for you until {holdExpiresAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST. Once you send the transaction ID it stays held while we check.</p>}
      <UpiCheckout paymentId={payment.id} payUri={payUri} qrSvg={qrSvg} vpa={payee.vpa} payeeName={payee.name} amountLabel={formatINR(payment.amountPaise)} reference={reference} />
    </>
  );
}
