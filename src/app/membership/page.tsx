import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { formatINR } from "@/lib/commerce/money";
import { Container, Notice } from "@/components/ui/kit";
import { IconCheck } from "@/components/ui/icons";
import { PlanButton } from "./plan-button";
import { CancelSubscription } from "./cancel-subscription";

export const metadata: Metadata = { title: "Membership", description: "Temple Free, Temple Plus, and plans for professionals." };
export const dynamic = "force-dynamic";

export default async function MembershipPage({ searchParams }: { searchParams: Promise<{ activated?: string }> }) {
  const { activated } = await searchParams;
  const viewer = await getViewer();
  const [plans, sub] = await Promise.all([
    prisma.plan.findMany({ where: { active: true }, orderBy: [{ audience: "asc" }, { order: "asc" }] }),
    viewer ? prisma.subscription.findFirst({ where: { userId: viewer.id, status: { in: ["ACTIVE", "TRIALING"] }, plan: { audience: "CONSUMER" } }, include: { plan: true } }) : null,
  ]);
  const consumer = plans.filter((p) => p.audience === "CONSUMER");
  const pro = plans.filter((p) => p.audience === "PROFESSIONAL");
  return (
    <Container className="pb-24 pt-10 md:pt-16">
      <div className="mx-auto max-w-2xl text-center">
        <p className="t-eyebrow">Membership</p>
        <h1 className="t-title mt-3">Everything you need to begin is free.</h1>
        <p className="t-lede mt-4">Temple Plus opens every room, every journey and the full studio — and supports the work of keeping this place honest and calm.</p>
      </div>
      {activated && <div className="mx-auto mt-8 max-w-2xl"><Notice title="Welcome to Temple Plus.">Your membership is active.</Notice></div>}
      {sub && (
        <div className="mx-auto mt-8 max-w-2xl">
          <Notice>
            You&apos;re on <strong>{sub.plan.name}</strong>{sub.cancelAtPeriodEnd ? `, ending ${sub.currentPeriodEnd.toLocaleDateString("en-IN")}` : `, renewing ${sub.currentPeriodEnd.toLocaleDateString("en-IN")}`}. {!sub.cancelAtPeriodEnd && <CancelSubscription id={sub.id} />}
          </Notice>
        </div>
      )}
      <ul className="mx-auto mt-12 grid max-w-5xl gap-4 md:grid-cols-3">
        {consumer.map((p) => {
          const current = sub ? sub.plan.code === p.code : p.pricePaise === 0;
          return (
            <li key={p.code} className={`surface flex flex-col p-7 ${p.code === "temple_plus_year" ? "!border-[var(--brass)]" : ""}`}>
              <p className="font-display text-2xl">{p.name}</p>
              <p className="text-sm text-[var(--atmo-muted)]">{p.tagline}</p>
              <p className="mt-5 font-display text-4xl">{p.pricePaise ? formatINR(p.pricePaise) : "₹0"}<span className="text-base text-[var(--atmo-muted)]">{p.interval === "month" ? " / month" : p.interval === "year" ? " / year" : ""}</span></p>
              {p.trialDays > 0 && <p className="mt-1 text-xs text-[var(--atmo-muted)]">Trial periods are configured but not yet enforced in test mode.</p>}
              <ul className="mt-5 flex-1 space-y-2 text-sm">
                {(p.features as string[]).map((f) => (<li key={f} className="flex gap-2"><IconCheck size={16} className="mt-0.5 shrink-0 text-[var(--forest)]" />{f}</li>))}
              </ul>
              <div className="mt-7">
                {current ? <span className="badge">Your plan</span> : !viewer ? <Link href="/sign-in?callbackUrl=/membership" className="btn btn-outline w-full">Sign in to choose</Link> : p.pricePaise === 0 ? null : <PlanButton code={p.code} label={`Choose ${p.interval === "year" ? "annual" : "monthly"}`} withCoupon />}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mx-auto mt-6 max-w-2xl text-center text-xs text-[var(--atmo-muted)]">Prices include GST. Live payments are not yet enabled on this deployment — choosing a plan uses clearly-marked test mode.</p>

      <section id="professionals" className="mx-auto mt-24 max-w-5xl scroll-mt-24">
        <h2 className="t-title text-center">For professionals</h2>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {pro.map((p) => (
            <li key={p.code} className="surface p-7">
              <p className="font-display text-2xl">{p.name}</p>
              <p className="text-sm text-[var(--atmo-muted)]">{p.tagline}</p>
              <p className="mt-4 font-display text-3xl">{p.pricePaise ? `${formatINR(p.pricePaise)}/mo` : "Free"}</p>
              <ul className="mt-5 space-y-2 text-sm">{(p.features as string[]).map((f) => (<li key={f} className="flex gap-2"><IconCheck size={16} className="mt-0.5 shrink-0 text-[var(--forest)]" />{f}</li>))}</ul>
            </li>
          ))}
        </ul>
        <div className="mt-8 text-center"><Link href="/pro/apply" className="btn btn-primary">Apply as a professional</Link></div>
      </section>
    </Container>
  );
}
