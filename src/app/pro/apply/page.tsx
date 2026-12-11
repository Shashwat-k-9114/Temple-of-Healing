import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { applyAsExpert } from "@/lib/actions/experts";
import { Container } from "@/components/ui/kit";
import { ExpertForm } from "../expert-form";

export const metadata: Metadata = { title: "Apply as a professional" };

export default async function ApplyPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in?callbackUrl=/pro/apply");
  if (await prisma.expertProfile.findUnique({ where: { userId: viewer.id } })) redirect("/pro");
  return (
    <Container width="narrow" className="py-10 md:py-16">
      <p className="t-eyebrow">Temple Professionals</p>
      <h1 className="t-title mt-3">Build your practice on Temple of Healing.</h1>
      <p className="t-lede mt-4 max-w-2xl">Create your profile, add your credentials, and our verification team will review them. Your storefront goes live only once verified — verification is free and cannot be purchased.</p>
      <ol className="mt-8 grid gap-3 text-sm sm:grid-cols-3">
        {["Tell us about your practice", "Add credentials for review", "Go live and start accepting bookings"].map((s, i) => (
          <li key={s} className="surface p-4">
            <span className="font-display text-2xl text-[var(--brass-text)]">{i + 1}</span>
            <p className="mt-1">{s}</p>
          </li>
        ))}
      </ol>
      <div className="mt-12">
        <ExpertForm action={applyAsExpert} submitLabel="Create my profile" />
      </div>
      <p className="mt-10 text-xs text-[var(--atmo-muted)]">
        By applying you agree to our <Link href="/terms" className="underline">professional terms</Link>, including our rules against promising cures and against advising clients to stop medical treatment.
      </p>
    </Container>
  );
}
