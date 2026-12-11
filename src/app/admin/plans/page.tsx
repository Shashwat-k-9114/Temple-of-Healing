import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { updatePlan, updateCommission, createCoupon } from "@/lib/actions/admin-ops";
import { isEnabled } from "@/lib/platform/flags";
import { Notice } from "@/components/ui/kit";
import { AdminTitle, Table, td } from "../ui";
import { ActionForm } from "../actions-ui";

export const metadata = { title: "Admin · Plans & fees" };

export default async function AdminPlans() {
  await requirePagePermission("finance.plans");
  const [plans, rules, coupons, tax, clinicalPct] = await Promise.all([prisma.plan.findMany({ orderBy: [{ audience: "asc" }, { order: "asc" }] }), prisma.commissionRule.findMany(), prisma.coupon.findMany({ orderBy: { createdAt: "desc" } }), prisma.taxSetting.findMany(), isEnabled("clinical_percentage_commission")]);
  return (
    <div className="space-y-12">
      <AdminTitle eyebrow="Commerce" title="Plans, fees & coupons" />
      <section>
        <h2 className="t-heading">Plans</h2>
        <p className="mt-1 text-sm text-[var(--atmo-muted)]">Prices are commercial hypotheses — change them here without a deployment. Entitlements are fixed per plan in code.</p>
        <div className="mt-4"><Table head={["Plan", "Audience", "Price (₹)", "Interval", "Active", ""]}>
          {plans.map((p) => (
            <tr key={p.code}>
              <td className={td}>{p.name}<span className="block text-xs text-[var(--atmo-muted)]">{p.code}</span></td>
              <td className={td}>{p.audience.toLowerCase()}</td>
              <td className={td} colSpan={4}>
                <ActionForm action={updatePlan} className="flex flex-wrap items-center gap-3" success="Saved.">
                  <input type="hidden" name="code" value={p.code} />
                  <input name="priceRupees" type="number" min={0} step={1} defaultValue={p.pricePaise / 100} className="field !min-h-9 !w-28 !py-1" aria-label="Price" />
                  <span className="w-16">{p.interval}</span>
                  <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked={p.active} /> active</label>
                  <button type="submit" className="btn btn-outline btn-sm">Save</button>
                </ActionForm>
              </td>
            </tr>
          ))}
        </Table></div>
      </section>
      <section>
        <h2 className="t-heading">Commission & fees</h2>
        <div className="mt-3"><Notice tone="caution">Regulated healthcare consultations: percentage commissions are {clinicalPct ? "ALLOWED by the clinical_percentage_commission flag" : "blocked by default (clinical_percentage_commission flag is off)"}; a fixed software fee may be used instead. Confirm with professional/legal advisers before changing.</Notice></div>
        <ul className="mt-4 space-y-3">
          {rules.map((r) => (
            <li key={r.scope} className="surface p-4">
              <p className="font-medium">{r.scope.toLowerCase().replace("_", " ")}</p>
              <p className="text-xs text-[var(--atmo-muted)]">{r.notes}</p>
              <ActionForm action={updateCommission} className="mt-3 flex flex-wrap items-center gap-3" success="Saved.">
                <input type="hidden" name="scope" value={r.scope} />
                <label className="text-sm">% <input name="percent" type="number" min={0} max={50} step={0.5} defaultValue={r.percentBps / 100} className="field !inline-block !min-h-9 !w-20 !py-1" /></label>
                <label className="text-sm">fixed ₹ <input name="fixedRupees" type="number" min={0} step={1} defaultValue={r.fixedFeePaise / 100} className="field !inline-block !min-h-9 !w-24 !py-1" /></label>
                <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="enabled" defaultChecked={r.enabled} /> enabled</label>
                <button type="submit" className="btn btn-outline btn-sm">Save</button>
              </ActionForm>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-[var(--atmo-muted)]">Tax: {tax.map((t) => `${t.name} ${(t.rateBps / 100).toFixed(0)}% ${t.inclusive ? "inclusive" : "exclusive"}${t.active ? "" : " (inactive)"}`).join(", ")} — applied to platform fees and platform sales. Requires review by a chartered accountant before live payments.</p>
      </section>
      <section>
        <h2 className="t-heading">Coupons</h2>
        <ul className="mt-3 space-y-1 text-sm">{coupons.map((c) => <li key={c.id}>{c.code} · {c.percentOff ?? 0}% off · {c.redemptions}/{c.maxRedemptions ?? "∞"} used {c.active ? "" : "· inactive"}</li>)}</ul>
        <ActionForm action={createCoupon} className="mt-4 flex flex-wrap gap-2" success="Coupon created."><input name="code" required placeholder="CODE" className="field !w-32" aria-label="Code" /><input name="percentOff" type="number" min={1} max={100} required placeholder="% off" className="field !w-24" aria-label="Percent off" /><input name="maxRedemptions" type="number" min={1} required placeholder="Max uses" className="field !w-28" aria-label="Max redemptions" /><button type="submit" className="btn btn-outline">Create</button></ActionForm>
      </section>
    </div>
  );
}
