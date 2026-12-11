import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { formatINR } from "@/lib/commerce/money";
import { upiPayee, upiReference } from "@/lib/commerce/upi";
import { isEnabled } from "@/lib/platform/flags";
import { confirmUpiPayment, markUpiRefundSent, rejectUpiPayment } from "@/lib/actions/upi";
import { Notice } from "@/components/ui/kit";
import { AdminTitle, Table, td } from "../../ui";
import { ActionForm } from "../../actions-ui";

export const metadata = { title: "Admin · UPI verification" };
export const dynamic = "force-dynamic";

const when = (d: Date | null) => (d ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(d) : "—");

export default async function UpiVerificationQueue() {
  const viewer = await requirePagePermission("finance.view");
  const canVerify = viewer.permissions.has("finance.verify_payments");
  const canRefund = viewer.permissions.has("finance.refund");
  const [enabled, marketplace, queue, recent, refunds] = await Promise.all([
    isEnabled("payments_upi_direct"),
    isEnabled("upi_direct_marketplace"),
    prisma.payment.findMany({ where: { provider: "upi", status: "AWAITING_VERIFICATION" }, orderBy: { utrSubmittedAt: "asc" }, include: { user: { select: { email: true, name: true } } } }),
    prisma.payment.findMany({ where: { provider: "upi", verifiedAt: { not: null } }, orderBy: { verifiedAt: "desc" }, take: 20 }),
    prisma.refund.findMany({ where: { status: "pending", payment: { provider: "upi" } }, orderBy: { createdAt: "asc" }, include: { payment: { include: { user: { select: { email: true } } } } } }),
  ]);
  const payee = upiPayee();
  const bookingIds = queue.filter((p) => p.purpose === "BOOKING").map((p) => p.refId);
  const bookings = new Map((await prisma.booking.findMany({ where: { id: { in: bookingIds } }, select: { id: true, status: true, holdExpiresAt: true } })).map((b) => [b.id, b]));

  return (
    <div className="space-y-12">
      <AdminTitle eyebrow="Commerce" title="UPI verification">
        <Link href="/admin/finance" className="btn btn-outline btn-sm">
          Payments & ledger
        </Link>
      </AdminTitle>

      <Notice tone={enabled && payee ? "info" : "caution"} title={enabled && payee ? `Direct UPI is on — paying to ${payee.vpa}` : "Direct UPI is off"}>
        {enabled && payee
          ? `Members pay ${payee.name} directly from any UPI app with no gateway fee. Nothing is fulfilled until someone here matches the UTR and amount against the bank statement. ${marketplace ? "It is also used for sales made on behalf of experts." : "Sales made on behalf of experts still use the other provider."}`
          : !payee
            ? "Set UPI_PAYEE_VPA and UPI_PAYEE_NAME in the deployment environment, then switch on payments_upi_direct in Settings."
            : "UPI_PAYEE_VPA is set. Switch on payments_upi_direct in Settings to offer it at checkout."}
      </Notice>

      <section>
        <h2 className="t-heading">Waiting for a match ({queue.length})</h2>
        <p className="mt-1 text-sm text-[var(--atmo-muted)]">
          Open the bank statement for {payee?.vpa ?? "the UPI account"}. Confirm only when a credit with this exact UTR and amount is there. You can&apos;t verify a payment you made yourself.
        </p>
        <div className="mt-4">
          <Table head={["Submitted", "Payer", "For", "Amount", "Reference", "UTR", canVerify ? "Decision" : "Status"]} empty={queue.length === 0}>
            {queue.map((p) => {
              const b = p.purpose === "BOOKING" ? bookings.get(p.refId) : null;
              const lapsed = b && (b.status !== "PENDING_PAYMENT" || (b.holdExpiresAt && b.holdExpiresAt < new Date()));
              return (
                <tr key={p.id}>
                  <td className={td}>{when(p.utrSubmittedAt)}</td>
                  <td className={td}>
                    {p.user.name ?? "—"}
                    <br />
                    <span className="text-xs text-[var(--atmo-muted)]">{p.user.email}</span>
                  </td>
                  <td className={td}>
                    {p.purpose.toLowerCase()}
                    {lapsed && <span className="mt-1 block text-xs text-[var(--danger)]">Hold lapsed — if the money arrived, refund it from the bank app and reject with that note.</span>}
                  </td>
                  <td className={`${td} tabular-nums font-medium`}>{formatINR(p.amountPaise)}</td>
                  <td className={`${td} font-mono text-xs`}>{upiReference(p.id)}</td>
                  <td className={`${td} font-mono text-xs`}>{p.upiUtr}</td>
                  <td className={td}>
                    {canVerify ? (
                      <div className="space-y-3">
                        <ActionForm action={confirmUpiPayment} success="Confirmed and fulfilled.">
                          <input type="hidden" name="paymentId" value={p.id} />
                          <input name="note" className="field !py-1.5 text-xs" placeholder="Statement line / note (optional)" aria-label="Verification note" />
                          <button className="btn btn-primary btn-sm mt-2">Matched — confirm</button>
                        </ActionForm>
                        <ActionForm action={rejectUpiPayment} success="Rejected; payer notified.">
                          <input type="hidden" name="paymentId" value={p.id} />
                          <input name="reason" required minLength={5} className="field !py-1.5 text-xs" placeholder="Reason shown to the payer" aria-label="Reason for rejecting" />
                          <button className="btn btn-outline btn-sm mt-2">No match — reject</button>
                        </ActionForm>
                      </div>
                    ) : (
                      "Awaiting finance"
                    )}
                  </td>
                </tr>
              );
            })}
          </Table>
        </div>
      </section>

      <section>
        <h2 className="t-heading">Refunds to send by UPI ({refunds.length})</h2>
        <p className="mt-1 text-sm text-[var(--atmo-muted)]">Direct UPI has no refund API. Send each amount back to the payer from the bank app, then record the UTR here.</p>
        <div className="mt-4">
          <Table head={["Requested", "Payer", "Original UTR", "Amount", "Reason", canRefund ? "Record" : "Status"]} empty={refunds.length === 0}>
            {refunds.map((r) => (
              <tr key={r.id}>
                <td className={td}>{when(r.createdAt)}</td>
                <td className={td}>{r.payment.user.email}</td>
                <td className={`${td} font-mono text-xs`}>{r.payment.upiUtr ?? "—"}</td>
                <td className={`${td} tabular-nums font-medium`}>{formatINR(r.amountPaise)}</td>
                <td className={td}>{r.reason}</td>
                <td className={td}>
                  {canRefund ? (
                    <ActionForm action={markUpiRefundSent} success="Recorded; payer notified.">
                      <input type="hidden" name="refundId" value={r.id} />
                      <input name="reference" required inputMode="numeric" className="field !py-1.5 text-xs" placeholder="UTR of refund sent" aria-label="UTR of the refund you sent" />
                      <button className="btn btn-outline btn-sm mt-2">Mark sent</button>
                    </ActionForm>
                  ) : (
                    "Pending"
                  )}
                </td>
              </tr>
            ))}
          </Table>
        </div>
      </section>

      <section>
        <h2 className="t-heading">Recently decided</h2>
        <div className="mt-4">
          <Table head={["Decided", "Status", "Amount", "UTR", "Note"]} empty={recent.length === 0}>
            {recent.map((p) => (
              <tr key={p.id}>
                <td className={td}>{when(p.verifiedAt)}</td>
                <td className={td}>{p.status === "FAILED" ? "Rejected" : p.status.toLowerCase().replace("_", " ")}</td>
                <td className={`${td} tabular-nums`}>{formatINR(p.amountPaise)}</td>
                <td className={`${td} font-mono text-xs`}>{p.upiUtr}</td>
                <td className={td}>{p.verificationNote ?? "—"}</td>
              </tr>
            ))}
          </Table>
        </div>
      </section>
    </div>
  );
}
