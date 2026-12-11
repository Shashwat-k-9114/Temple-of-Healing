import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { Container, EmptyState, Notice } from "@/components/ui/kit";

export const metadata: Metadata = { title: "My registrations" };

export default async function Registered({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r } = await searchParams;
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in?callbackUrl=/experiences/registered");
  const regs = await prisma.eventRegistration.findMany({ where: { userId: viewer.id, status: { not: "CANCELLED" } }, include: { event: true }, orderBy: { event: { startsAt: "asc" } } });
  return (
    <Container width="narrow" className="pb-24 pt-10 md:pt-16">
      <p className="t-eyebrow">Temple Experiences</p>
      <h1 className="t-title mt-3">My registrations</h1>
      {r && <div className="mt-6"><Notice title="You're registered.">See you there.</Notice></div>}
      {regs.length === 0 ? <div className="mt-10"><EmptyState title="No registrations yet." action={<Link href="/experiences" className="btn btn-primary">Browse experiences</Link>} /></div> : (
        <ul className="mt-10 divide-y hairline border-y hairline">
          {regs.map((g) => (<li key={g.id}><Link href={`/experiences/${g.event.slug}`} className="flex justify-between gap-4 py-4"><span><span className="block font-display text-xl">{g.event.title}</span><span className="text-sm text-[var(--atmo-muted)]">{g.event.startsAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}</span></span><span className="badge self-center capitalize">{g.status.toLowerCase().replace("_", " ")}</span></Link></li>))}
        </ul>
      )}
    </Container>
  );
}
