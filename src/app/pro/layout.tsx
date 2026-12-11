import type { ReactNode } from "react";
import { getViewer } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { ProNav } from "./pro-nav";

export default async function ProLayout({ children }: { children: ReactNode }) {
  const viewer = await getViewer();
  const expert = viewer ? await prisma.expertProfile.findUnique({ where: { userId: viewer.id }, select: { id: true } }) : null;
  if (!expert) return <div data-atmosphere="day" className="min-h-[60vh] bg-[var(--atmo-bg)] text-[var(--atmo-ink)]">{children}</div>;
  return (
    <div data-atmosphere="day" className="min-h-screen bg-[var(--atmo-bg)] text-[var(--atmo-ink)]">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 pb-24 pt-6 sm:px-6 lg:grid-cols-[13rem_1fr] lg:pt-10">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <p className="t-eyebrow mb-3 hidden lg:block">Temple Professionals</p>
          <ProNav />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
