import type { Metadata } from "next";
import Link from "next/link";
import { getViewer } from "@/lib/authz";
import { Container } from "@/components/ui/kit";
import { SupportForm } from "./support-form";

export const metadata: Metadata = { title: "Support" };

export default async function SupportPage() {
  const viewer = await getViewer();
  return (
    <Container width="text" className="pb-24 pt-10 md:pt-16">
      <p className="t-eyebrow">Support</p>
      <h1 className="t-title mt-3">How can we help?</h1>
      <p className="mt-3 text-[var(--atmo-muted)]">Temple of Healing support can help with accounts, bookings, billing and safety concerns. We can&apos;t give medical advice. In an emergency in India, call 112; for mental-health support, Tele-MANAS 14416 (free, 24×7).</p>
      <div className="mt-10">{viewer ? <SupportForm /> : <Link href="/sign-in?callbackUrl=/support" className="btn btn-primary">Sign in to contact support</Link>}</div>
    </Container>
  );
}
