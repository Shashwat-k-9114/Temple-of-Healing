import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { availableSlots } from "@/lib/booking/bookings";
import { formatINR } from "@/lib/commerce/money";
import { Container, Notice } from "@/components/ui/kit";
import { SlotPicker } from "./slot-picker";

export const metadata: Metadata = { title: "Book a consultation" };
export const dynamic = "force-dynamic";

export default async function BookPage({ params, searchParams }: { params: Promise<{ slug: string; serviceId: string }>; searchParams: Promise<{ at?: string }> }) {
  const [{ slug, serviceId }, { at }] = await Promise.all([params, searchParams]);
  const viewer = await getViewer();
  if (!viewer) redirect(`/sign-in?callbackUrl=${encodeURIComponent(`/experts/${slug}/book/${serviceId}`)}`);
  const service = await prisma.expertService.findUnique({ where: { id: serviceId }, include: { expert: true } });
  if (!service || service.expert.slug !== slug || !service.active || service.expert.status !== "VERIFIED") notFound();
  const slots = await availableSlots(service.id, 21);

  return (
    <Container width="narrow" className="pb-24 pt-10 md:pt-14">
      <Link href={`/experts/${slug}`} className="t-eyebrow hover:underline">
        {service.expert.displayName}
      </Link>
      <h1 className="t-title mt-3">{service.title}</h1>
      <p className="mt-2 text-[var(--atmo-muted)]">
        {service.durationMin} minutes · {service.format === "VIDEO" ? "secure video" : service.format === "PHONE" ? "phone" : "in person"} · {formatINR(service.pricePaise, { free: "Free" })}
      </p>
      {service.expert.isDemo && (
        <div className="mt-6">
          <Notice tone="demo">Demonstration profile — this booking uses test mode. No money moves and no consultation will take place.</Notice>
        </div>
      )}
      {service.isClinical && (
        <div className="mt-6">
          <Notice tone="info">This is a consultation with a regulated healthcare professional. If you are in crisis or need urgent care, please call 112 or go to your nearest hospital rather than waiting for an appointment.</Notice>
        </div>
      )}
      <div className="mt-10">
        <SlotPicker serviceId={service.id} timeZone={service.expert.timezone} slots={slots.map((s) => s.toISOString())} preselected={at ?? null} priceLabel={formatINR(service.pricePaise, { free: "Free" })} />
      </div>
    </Container>
  );
}
