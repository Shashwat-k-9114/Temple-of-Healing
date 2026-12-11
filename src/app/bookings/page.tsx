import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { Container, EmptyState } from "@/components/ui/kit";

export const metadata: Metadata = { title: "Consultations" };

const STATUS: Record<string, string> = { PENDING_PAYMENT: "Awaiting payment", CONFIRMED: "Confirmed", CANCELLED: "Cancelled", COMPLETED: "Completed", NO_SHOW: "Missed", REFUNDED: "Refunded", EXPIRED: "Hold expired" };

export default async function BookingsPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in?callbackUrl=/bookings");
  const bookings = await prisma.booking.findMany({ where: { clientId: viewer.id, status: { not: "EXPIRED" } }, orderBy: { startsAt: "desc" }, include: { expert: true, service: true } });
  const now = new Date();
  const upcoming = bookings.filter((b) => b.startsAt >= now && ["CONFIRMED", "PENDING_PAYMENT"].includes(b.status)).reverse();
  const past = bookings.filter((b) => !upcoming.includes(b));
  const Row = ({ b }: { b: (typeof bookings)[number] }) => (
    <li>
      <Link href={`/bookings/${b.id}`} className="grid grid-cols-[1fr_auto] items-center gap-4 py-4">
        <span>
          <span className="block font-display text-lg">
            {b.service.title} · {b.expert.displayName}
          </span>
          <span className="text-sm text-[var(--atmo-muted)]">{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: b.expert.timezone }).format(b.startsAt)}</span>
        </span>
        <span className="badge">{STATUS[b.status]}</span>
      </Link>
    </li>
  );
  return (
    <Container width="narrow" className="pb-24 pt-10 md:pt-16">
      <p className="t-eyebrow">You</p>
      <h1 className="t-title mt-3">Consultations</h1>
      {bookings.length === 0 ? (
        <div className="mt-10">
          <EmptyState title="No consultations yet." body="When you book time with an expert, it will appear here." action={<Link href="/experts" className="btn btn-primary">Find an expert</Link>} />
        </div>
      ) : (
        <>
          <section className="mt-10">
            <h2 className="t-eyebrow">Upcoming</h2>
            {upcoming.length ? <ul className="mt-2 divide-y hairline border-y hairline">{upcoming.map((b) => <Row key={b.id} b={b} />)}</ul> : <p className="mt-3 text-sm text-[var(--atmo-muted)]">Nothing upcoming.</p>}
          </section>
          {past.length > 0 && (
            <section className="mt-12">
              <h2 className="t-eyebrow">History</h2>
              <ul className="mt-2 divide-y hairline border-y hairline">{past.map((b) => <Row key={b.id} b={b} />)}</ul>
            </section>
          )}
        </>
      )}
    </Container>
  );
}
