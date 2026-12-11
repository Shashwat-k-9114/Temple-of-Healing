import Link from "next/link";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { formatINR } from "@/lib/commerce/money";
import { adminRefund, preparePayouts, advancePayout } from "@/lib/actions/admin-ops";
import { Stat, Notice } from "@/components/ui/kit";
import { AdminTitle, Table, td } from "../ui";
import { ActionForm, ActionButton } from "../actions-ui";

export const metadata = { title: "Admin · Finance" };
export const dynamic = "force-dynamic";

export default async function AdminFinance() {
  const viewer = await requirePagePermission("finance.view");
  const [payments, balances, payouts, unbalanced] = await Promise.all([
    prisma.payment.findMany({ orderBy: { createdAt: "desc" }, take: 60, include: { refunds: true, user: { select: { email: true } } } }),
    prisma.ledgerEntry.groupBy({ by: ["account"], _sum: { amountPaise: true } }),
    prisma.payout.findMany({ orderBy: { createdAt: "desc" }, take: 40, include: { expert: { select: { displayName: true } } } }),
    // Reconciliation: every payment's ledger postings must sum to zero.
    prisma.$queryRaw<{ paymentId: string; total: bigint }[]>`SELECT "paymentId", SUM("amountPaise") AS total FROM "LedgerEntry" WHERE "paymentId" IS NOT NULL GROUP BY "paymentId" HAVING SUM("amountPaise") <> 0`,
  ]);
  const bal = (a: string) => balances.find((b) => b.account === a)?._sum.amountPaise ?? 0;
  const expertOwed = balances.filter((b) => b.account.startsWith("expert_payable:")).reduce((a, b) => a + (b._sum.amountPaise ?? 0), 0);
  const paidCount = payments.filter((p) => p.status === "PAID").length;
  const paidWithoutLedger = await prisma.payment.count({ where: { status: { in: ["PAID", "REFUNDED", "PARTIALLY_REFUNDED"] }, amountPaise: { gt: 0 }, ledger: { none: {} } } });
  return (
    <div className="space-y-12">
      <AdminTitle eyebrow="Commerce" title="Payments, ledger & payouts">
        <Link href="/admin/finance/upi" className="btn btn-outline btn-sm">
          UPI verification
        </Link>
      </AdminTitle>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Collected (gross, net of refunds)" value={formatINR(bal("customer_cash"))} />
        <Stat label="Platform revenue" value={formatINR(-bal("platform_revenue"))} />
        <Stat label="Tax payable" value={formatINR(-bal("tax_payable"))} />
        <Stat label="Owed to experts" value={formatINR(-expertOwed)} />
      </div>
      <section>
        <h2 className="t-heading">Reconciliation</h2>
        {unbalanced.length === 0 && paidWithoutLedger === 0 ? (
          <Notice>All {paidCount} recent paid payments reconcile: every payment&apos;s ledger postings sum to zero, and no paid payment is missing its postings.</Notice>
        ) : (
          <Notice tone="danger" title="Reconciliation issues">{unbalanced.length} payment(s) with unbalanced postings; {paidWithoutLedger} paid payment(s) without postings. Investigate before payouts.</Notice>
        )}
      </section>
      <section>
        <h2 className="t-heading">Recent payments</h2>
        <div className="mt-4"><Table head={["Date", "Payer", "Purpose", "Amount", "Fee + tax", "Status", "Provider", "Refund"]}>
          {payments.map((p) => {
            const refunded = p.refunds.reduce((a, r) => a + r.amountPaise, 0);
            return (
              <tr key={p.id}>
                <td className={td}>{p.createdAt.toLocaleDateString("en-IN")}</td>
                <td className={td}>{p.user.email}</td>
                <td className={td}>{p.purpose.toLowerCase()}{p.invoiceNumber && <Link href={`/receipts/${p.id}`} className="block text-xs underline">{p.invoiceNumber}</Link>}</td>
                <td className={td}>{formatINR(p.amountPaise)}{refunded ? <span className="block text-xs">−{formatINR(refunded)} refunded</span> : null}</td>
                <td className={td}>{formatINR(p.platformFeePaise + p.taxPaise)}</td>
                <td className={td}>{p.status.toLowerCase().replace("_", " ")}</td>
                <td className={td}>{p.provider}</td>
                <td className={td}>{viewer.permissions.has("finance.refund") && ["PAID", "PARTIALLY_REFUNDED"].includes(p.status) && (
                  <ActionForm action={adminRefund} className="flex flex-wrap gap-1" success="Refunded.">
                    <input type="hidden" name="paymentId" value={p.id} /><input type="hidden" name="nonce" value={randomBytes(6).toString("hex")} />
                    <input name="amountRupees" type="number" min={1} step={1} placeholder="₹ (blank = full)" className="field !min-h-8 !w-28 !py-1 text-xs" aria-label="Refund amount" />
                    <input name="reason" required placeholder="Reason" className="field !min-h-8 !w-28 !py-1 text-xs" aria-label="Reason" />
                    <button type="submit" className="btn btn-danger btn-sm !min-h-8">Refund</button>
                  </ActionForm>
                )}</td>
              </tr>
            );
          })}
        </Table></div>
      </section>
      <section>
        <div className="flex items-end justify-between"><h2 className="t-heading">Payouts</h2>{viewer.permissions.has("finance.payouts") && <ActionButton action={preparePayouts} label="Prepare payouts from balances" />}</div>
        <p className="mt-1 text-sm text-[var(--atmo-muted)]">Approval and payment confirmation must be done by different people. Bank transfers happen outside the platform until a payout provider is connected.</p>
        <div className="mt-4"><Table head={["Expert", "Amount", "Period", "Status", "Action"]} empty={payouts.length === 0}>
          {payouts.map((p) => (
            <tr key={p.id}>
              <td className={td}>{p.expert.displayName}</td>
              <td className={td}>{formatINR(p.amountPaise)}</td>
              <td className={td}>{p.periodStart.toLocaleDateString("en-IN")} – {p.periodEnd.toLocaleDateString("en-IN")}</td>
              <td className={td}>{p.status.toLowerCase()}{p.reference ? ` · ${p.reference}` : ""}</td>
              <td className={td}>{viewer.permissions.has("finance.payouts") && p.status !== "PAID" && (
                <ActionForm action={advancePayout} className="flex flex-wrap gap-1" success="Updated.">
                  <input type="hidden" name="id" value={p.id} />
                  {p.status === "PENDING" && <button name="to" value="APPROVED" className="btn btn-outline btn-sm">Approve</button>}
                  {p.status === "APPROVED" && <><input name="reference" placeholder="Bank ref" className="field !min-h-8 !w-28 !py-1 text-xs" aria-label="Bank reference" /><button name="to" value="PAID" className="btn btn-primary btn-sm">Mark paid</button></>}
                  <button name="to" value="FAILED" className="btn btn-quiet btn-sm">Failed</button>
                </ActionForm>
              )}</td>
            </tr>
          ))}
        </Table></div>
      </section>
    </div>
  );
}
