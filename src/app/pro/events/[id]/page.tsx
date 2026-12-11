import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireExpert } from "../../lib";
import { AttendanceToggle, CancelEventButton } from "./event-tools";

export const metadata = { title: "Event" };

export default async function ProEvent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { expert } = await requireExpert();
  const e = await prisma.event.findUnique({ where: { id }, include: { registrations: { include: { user: { select: { name: true } } }, orderBy: { createdAt: "asc" } } } });
  if (!e || e.organizerId !== expert.id) notFound();
  const by = (s: string) => e.registrations.filter((r) => r.status === s);
  const fb = e.registrations.filter((r) => r.feedbackRating);
  return (
    <div className="space-y-10">
      <div>
        <Link href="/pro/events" className="t-eyebrow hover:underline">Events</Link>
        <h1 className="t-title mt-2">{e.title}</h1>
        <p className="mt-2 text-sm">Status: <span className="capitalize">{e.status.toLowerCase().replace("_", " ")}</span> · <Link href={`/experiences/${e.slug}`} className="underline">View listing</Link></p>
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-4">
        {[["Confirmed", by("CONFIRMED").length], ["Attended", by("ATTENDED").length], ["Awaiting payment", by("PENDING_PAYMENT").length], ["Waitlisted", by("WAITLISTED").length]].map(([l, v]) => <div key={l as string} className="surface p-4"><dt className="text-xs uppercase tracking-[0.12em] text-[var(--atmo-muted)]">{l}</dt><dd className="font-display text-2xl">{v}</dd></div>)}
      </dl>
      <section>
        <h2 className="t-heading">Attendees</h2>
        <ul className="mt-4 divide-y hairline border-y hairline text-sm">
          {e.registrations.filter((r) => r.status !== "CANCELLED").map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2.5"><span>{r.user.name ?? "Participant"} <span className="text-[var(--atmo-muted)]">· {r.status.toLowerCase().replace("_", " ")}</span></span>{["CONFIRMED", "ATTENDED"].includes(r.status) && <AttendanceToggle id={r.id} attended={r.status === "ATTENDED"} />}</li>
          ))}
        </ul>
      </section>
      {fb.length > 0 && <section><h2 className="t-heading">Feedback</h2><p className="mt-2 text-sm">★ {(fb.reduce((a, r) => a + (r.feedbackRating ?? 0), 0) / fb.length).toFixed(1)} from {fb.length}</p><ul className="mt-3 space-y-2 text-sm">{fb.filter((r) => r.feedback).map((r) => <li key={r.id} className="border-l-2 border-[var(--brass)] pl-3">“{r.feedback}”</li>)}</ul></section>}
      {e.status !== "CANCELLED" && e.startsAt > new Date() && <CancelEventButton id={e.id} />}
    </div>
  );
}
