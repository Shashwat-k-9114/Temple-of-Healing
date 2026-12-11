import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { formatINR } from "@/lib/commerce/money";
import { Mark } from "@/components/art/motifs";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Receipt" };

export default async function ReceiptPage({ params }: { params: Promise<{ paymentId: string }> }) {
  const { paymentId } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect(`/sign-in?callbackUrl=/receipts/${paymentId}`);
  const p = await prisma.payment.findUnique({ where: { id: paymentId }, include: { refunds: true, user: { select: { name: true, email: true } } } });
  const isPayee = p?.payeeExpertId ? (await prisma.expertProfile.findUnique({ where: { id: p.payeeExpertId } }))?.userId === viewer.id : false;
  if (!p || (p.userId !== viewer.id && !isPayee && !viewer.permissions.has("finance.view")) || !p.invoiceNumber) notFound();
  const refunded = p.refunds.reduce((a, r) => a + r.amountPaise, 0);
  return (
    <div className="mx-auto max-w-xl px-6 py-14">
      <div className="flex items-center justify-between">
        <Mark size={32} />
        <PrintButton />
      </div>
      <h1 className="mt-8 font-display text-3xl">Receipt</h1>
      <p className="text-sm text-[var(--atmo-muted)]">{p.invoiceNumber} · {p.paidAt?.toLocaleDateString("en-IN", { dateStyle: "long" })}</p>
      {p.provider === "test" && <p className="mt-3 rounded-md border border-dashed px-3 py-2 text-sm">Test-mode receipt — no money was charged.</p>}
      <dl className="mt-8 divide-y hairline border-y hairline text-sm">
        <div className="flex justify-between py-2"><dt>Billed to</dt><dd>{p.user.name ?? p.user.email}</dd></div>
        <div className="flex justify-between py-2"><dt>Item</dt><dd className="capitalize">{p.purpose.toLowerCase()} · {p.refId.slice(0, 10)}</dd></div>
        <div className="flex justify-between py-2"><dt>Amount</dt><dd>{formatINR(p.amountPaise + p.discountPaise)}</dd></div>
        {p.discountPaise > 0 && <div className="flex justify-between py-2"><dt>Discount ({p.couponCode})</dt><dd>−{formatINR(p.discountPaise)}</dd></div>}
        <div className="flex justify-between py-2 font-semibold"><dt>Total paid</dt><dd>{formatINR(p.amountPaise)}</dd></div>
        <div className="flex justify-between py-2 text-[var(--atmo-muted)]"><dt>of which GST on platform fee</dt><dd>{formatINR(p.taxPaise)}</dd></div>
        {refunded > 0 && <div className="flex justify-between py-2"><dt>Refunded</dt><dd>−{formatINR(refunded)}</dd></div>}
      </dl>
      <p className="mt-8 text-xs leading-relaxed text-[var(--atmo-muted)]">Temple of Healing (operator details and GSTIN to be configured before live payments). This receipt is generated from the platform ledger.</p>
    </div>
  );
}
