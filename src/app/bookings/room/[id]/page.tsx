import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { roomOpen } from "@/lib/booking/bookings";
import { Container } from "@/components/ui/kit";

export const metadata: Metadata = { title: "Video consultation" };
export const dynamic = "force-dynamic";

/**
 * Video consultation room. Participants only, inside the access window.
 * Uses Jitsi Meet with an unguessable 24-byte room name. For production,
 * replace with a JWT-authenticated provider (Jitsi as a Service, Daily, 100ms)
 * — see README "External integrations".
 */
export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect(`/sign-in?callbackUrl=/bookings/room/${id}`);
  const b = await prisma.booking.findUnique({ where: { id }, include: { expert: true, service: true } });
  if (!b || (b.clientId !== viewer.id && b.expert.userId !== viewer.id) || !b.meetingRoom) notFound();
  const back = b.clientId === viewer.id ? `/bookings/${b.id}` : `/pro/bookings`;
  if (!roomOpen(b)) {
    return (
      <Container width="text" className="py-20 text-center">
        <h1 className="t-title">The room isn&apos;t open right now.</h1>
        <p className="mt-3 text-[var(--atmo-muted)]">It opens 15 minutes before the consultation and closes 30 minutes after it ends.</p>
        <Link href={back} className="btn btn-outline mt-8">
          Back
        </Link>
      </Container>
    );
  }
  const room = `TempleOfHealing-${b.meetingRoom}`;
  const displayName = encodeURIComponent(b.clientId === viewer.id ? (viewer.name ?? "Client") : b.expert.displayName);
  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col bg-[var(--stillness)] lg:h-[calc(100dvh-4rem)]" data-atmosphere="sanctum">
      <div className="flex items-center justify-between px-4 py-2 text-sm text-[#cfc9bb]">
        <span>
          {b.service.title} · {b.expert.displayName}
        </span>
        <Link href={back} className="btn btn-quiet btn-sm !text-[#efe9dd]">
          Leave
        </Link>
      </div>
      <iframe
        title="Video consultation"
        src={`https://meet.jit.si/${room}#userInfo.displayName="${displayName}"&config.prejoinPageEnabled=true&config.disableDeepLinking=true`}
        allow="camera; microphone; fullscreen; display-capture; autoplay"
        className="w-full flex-1 border-0"
      />
    </div>
  );
}
