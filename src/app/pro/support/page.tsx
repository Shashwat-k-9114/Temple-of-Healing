import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requireExpert } from "../lib";
import { SupportForm } from "@/app/support/support-form";

export const metadata: Metadata = { title: "Support" };

export default async function ProSupport() {
  const { viewer } = await requireExpert();
  const tickets = await prisma.supportTicket.findMany({ where: { userId: viewer.id }, orderBy: { createdAt: "desc" } });
  return (
    <div className="max-w-2xl">
      <p className="t-eyebrow">Support</p>
      <h1 className="t-title mt-2">How can we help?</h1>
      <div className="mt-8"><SupportForm /></div>
      {tickets.length > 0 && (
        <ul className="mt-10 divide-y hairline border-y hairline text-sm">
          {tickets.map((t) => (<li key={t.id} className="flex justify-between gap-3 py-3"><span>{t.subject}</span><span className="badge capitalize">{t.status.toLowerCase()}</span></li>))}
        </ul>
      )}
    </div>
  );
}
