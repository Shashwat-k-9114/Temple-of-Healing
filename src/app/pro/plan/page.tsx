import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { formatINR } from "@/lib/commerce/money";
import { IconCheck } from "@/components/ui/icons";
import { requireExpert } from "../lib";
import { PlanButton } from "@/app/membership/plan-button";

export const metadata: Metadata = { title: "Plan" };

export default async function ProPlanPage() {
  const { viewer, expert } = await requireExpert();
  const [plans, sub] = await Promise.all([
    prisma.plan.findMany({ where: { audience: "PROFESSIONAL", active: true }, orderBy: { order: "asc" } }),
    prisma.subscription.findFirst({ where: { userId: viewer.id, status: { in: ["ACTIVE", "TRIALING"] }, plan: { audience: "PROFESSIONAL" } }, include: { plan: true } }),
  ]);
  const current = sub?.plan.code ?? expert.planCode;
  return (
    <div>
      <p className="t-eyebrow">Plan</p>
      <h1 className="t-title mt-2">Tools for your practice</h1>
      <p className="mt-2 max-w-2xl text-sm text-[var(--atmo-muted)]">Plans add business tools. They never affect verification, search ranking among equally relevant experts, or your clients&apos; safety protections.</p>
      <ul className="mt-8 grid gap-4 lg:grid-cols-3">
        {plans.map((p) => (
          <li key={p.code} className={`surface flex flex-col p-6 ${current === p.code ? "!border-[var(--forest)]" : ""}`}>
            <p className="font-display text-2xl">{p.name}</p>
            <p className="text-sm text-[var(--atmo-muted)]">{p.tagline}</p>
            <p className="mt-4 font-display text-3xl">{p.pricePaise ? formatINR(p.pricePaise) : "Free"}<span className="text-base text-[var(--atmo-muted)]">{p.pricePaise ? " / month" : ""}</span></p>
            <ul className="mt-5 flex-1 space-y-2 text-sm">
              {(p.features as string[]).map((f) => (<li key={f} className="flex gap-2"><IconCheck size={16} className="mt-0.5 shrink-0 text-[var(--forest)]" />{f}</li>))}
            </ul>
            <div className="mt-6">{current === p.code ? <span className="badge">Current plan{sub?.cancelAtPeriodEnd ? " · ends at period end" : ""}</span> : <PlanButton code={p.code} label={p.pricePaise ? `Choose ${p.name}` : "Switch to Essential"} />}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
