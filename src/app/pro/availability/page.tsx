import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requireExpert } from "../lib";
import { AvailabilityEditor } from "./availability-editor";

export const metadata: Metadata = { title: "Availability" };

export default async function AvailabilityPage() {
  const { expert } = await requireExpert();
  const rules = await prisma.availabilityRule.findMany({ where: { expertId: expert.id }, orderBy: [{ weekday: "asc" }, { startMin: "asc" }] });
  return (
    <div>
      <p className="t-eyebrow">Availability</p>
      <h1 className="t-title mt-2">Your weekly hours</h1>
      <p className="mt-2 text-sm text-[var(--atmo-muted)]">Times are in {expert.timezone}. Clients see openings within these hours, minus existing bookings and buffers. Double-booking is prevented by the database itself.</p>
      <div className="mt-8"><AvailabilityEditor initial={rules.map((r) => ({ weekday: r.weekday, startMin: r.startMin, endMin: r.endMin }))} /></div>
    </div>
  );
}
