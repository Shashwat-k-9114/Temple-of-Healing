import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ledgerBalance } from "@/lib/commerce/payments";
import { formatINR } from "@/lib/commerce/money";
import { Notice, Stat } from "@/components/ui/kit";
import { requireExpert } from "../lib";

export const metadata: Metadata = { title: "Earnings" };

export default async function EarningsPage() {
  const { expert } = await requireExpert();
  const account = `expert_payable:${expert.id}`;
  const [balance, payments, payouts, totalEarned] = await Promise.all([
    ledgerBalance(account),
    prisma.payment.findMany({ where: { payeeExpertId: expert.id, status: { in: ["PAID", "REFUNDED", "PARTIALLY_REFUNDED"] } }, orderBy: { paidAt: "desc" }, take: 50, include: { refunds: true } }),
    prisma.payout.findMany({ where: { expertId: expert.id }, orderBy: { createdAt: "desc" } }),
    prisma.ledgerEntry.aggregate({ where: { account, amountPaise: { lt: 0 } }, _sum: { amountPaise: true } }),
  ]);
  return (
    <div>
      <p className="t-eyebrow">Earnings</p>
      <h1 className="t-title mt-2">Earnings & settlements</h1>
      {expert.isDemo && <div className="mt-5"><Notice tone="demo">Demonstration account — all figures come from test-mode payments.</Notice></div>}
      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        <Stat label="Owed to you" value={formatINR(-balance)} hint="Net of fees and refunds, less payouts" />
        <Stat label="Earned to date" value={formatINR(-(totalEarned._sum.amountPaise ?? 0))} />
        <Stat label="Payouts" value={payouts.length} hint={payouts[0] ? `Last: ${payouts[0].status.toLowerCase()}` : "None yet"} />
      </div>
      <p className="mt-4 text-sm text-[var(--atmo-muted)]">Payouts are prepared by our finance team each settlement cycle once bank details are verified. (Bank-detail collection and automated transfers require a payout provider — not yet connected.)</p>
      <section className="mt-12">
        <h2 className="t-heading">Transactions</h2>
        {payments.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--atmo-muted)]">No paid transactions yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.12em] text-[var(--atmo-muted)]">
                <tr><th className="py-2 font-semibold">Date</th><th className="font-semibold">Type</th><th className="font-semibold">Paid</th><th className="font-semibold">Platform fee + tax</th><th className="font-semibold">Your share</th><th className="font-semibold">Receipt</th></tr>
              </thead>
              <tbody className="divide-y hairline border-y hairline">
                {payments.map((p) => {
                  const refunded = p.refunds.reduce((a, r) => a + r.amountPaise, 0);
                  return (
                    <tr key={p.id}>
                      <td className="py-2.5">{p.paidAt?.toLocaleDateString("en-IN")}</td>
                      <td className="capitalize">{p.purpose.toLowerCase()}{refunded ? ` (refunded ${formatINR(refunded)})` : ""}</td>
                      <td>{formatINR(p.amountPaise)}</td>
                      <td>{formatINR(p.platformFeePaise + p.taxPaise)}</td>
                      <td>{formatINR(p.amountPaise - p.platformFeePaise - p.taxPaise)}</td>
                      <td>{p.invoiceNumber && <Link href={`/receipts/${p.id}`} className="underline">{p.invoiceNumber}</Link>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {payouts.length > 0 && (
        <section className="mt-12">
          <h2 className="t-heading">Payouts</h2>
          <ul className="mt-4 divide-y hairline border-y hairline text-sm">
            {payouts.map((p) => (
              <li key={p.id} className="flex justify-between py-2.5"><span>{p.periodStart.toLocaleDateString("en-IN")} – {p.periodEnd.toLocaleDateString("en-IN")}</span><span className="capitalize">{formatINR(p.amountPaise)} · {p.status.toLowerCase()}</span></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
