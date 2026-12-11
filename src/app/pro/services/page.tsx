import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { formatINR } from "@/lib/commerce/money";
import { Notice } from "@/components/ui/kit";
import { requireExpert } from "../lib";
import { ServiceEditor, ServiceToggle } from "./service-editor";

export const metadata: Metadata = { title: "Services" };

export default async function ServicesPage() {
  const { expert } = await requireExpert();
  const [services, rules] = await Promise.all([
    prisma.expertService.findMany({ where: { expertId: expert.id }, orderBy: { createdAt: "asc" } }),
    prisma.commissionRule.findMany(),
  ]);
  const rule = rules.find((r) => r.scope === (expert.kind === "REGULATED_CLINICAL" ? "SERVICE_CLINICAL" : "SERVICE_WELLBEING"));
  return (
    <div>
      <p className="t-eyebrow">Services</p>
      <h1 className="t-title mt-2">What you offer</h1>
      <div className="mt-5">
        <Notice>
          {expert.kind === "REGULATED_CLINICAL"
            ? `As a regulated professional, your consultations are not subject to a percentage commission${rule?.fixedFeePaise ? `; a fixed software fee of ${formatINR(rule.fixedFeePaise)} per booking applies` : ""}.`
            : `Platform fee on bookings: ${rule?.enabled ? `${(rule.percentBps / 100).toFixed(1)}%${rule.fixedFeePaise ? ` + ${formatINR(rule.fixedFeePaise)}` : ""}` : "none"}. Payment processing and taxes are shown on each receipt.`}
        </Notice>
      </div>
      <ul className="mt-8 divide-y hairline border-y hairline">
        {services.map((s) => (
          <li key={s.id} className="py-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-display text-xl">{s.title} {!s.active && <span className="badge ml-2">paused</span>}</p>
                <p className="text-sm text-[var(--atmo-muted)]">{s.format.toLowerCase().replace("_", " ")} · {s.durationMin} min · {formatINR(s.pricePaise, { free: "Free" })} · {s.bufferMin} min buffer</p>
              </div>
              <ServiceToggle id={s.id} active={s.active} />
            </div>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm underline">Edit</summary>
              <div className="mt-4"><ServiceEditor service={{ id: s.id, title: s.title, description: s.description, format: s.format, durationMin: s.durationMin, priceRupees: s.pricePaise / 100, bufferMin: s.bufferMin }} /></div>
            </details>
          </li>
        ))}
      </ul>
      <section className="mt-10">
        <h2 className="t-heading">Add a service</h2>
        <div className="mt-5"><ServiceEditor /></div>
      </section>
    </div>
  );
}
