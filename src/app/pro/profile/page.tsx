import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { updateExpertProfile } from "@/lib/actions/experts";
import { isMediaUploadEnabled } from "@/lib/storage/media";
import { Notice } from "@/components/ui/kit";
import { ExpertPortrait } from "@/components/expert-portrait";
import { ExpertForm } from "../expert-form";
import { requireExpert } from "../lib";
import { CredentialsPanel, SubmitForReview, PhotoUpload } from "./profile-panels";

export const metadata: Metadata = { title: "Profile & verification" };

export default async function ProProfilePage({ searchParams }: { searchParams: Promise<{ created?: string }> }) {
  const { created } = await searchParams;
  const { expert } = await requireExpert();
  const credentials = await prisma.expertCredential.findMany({ where: { expertId: expert.id }, orderBy: { createdAt: "desc" } });
  return (
    <div className="space-y-14">
      <div>
        <p className="t-eyebrow">Profile & verification</p>
        <h1 className="t-title mt-2">Your professional profile</h1>
        {created && <div className="mt-5"><Notice title="Profile created.">Next, add your credentials below and submit for verification.</Notice></div>}
        {expert.statusReason && !expert.isDemo && <div className="mt-5"><Notice tone={expert.status === "REJECTED" ? "danger" : "info"} title="Note from the verification team">{expert.statusReason}</Notice></div>}
      </div>
      <section>
        <h2 className="t-heading">Verification</h2>
        <p className="mt-2 text-sm text-[var(--atmo-muted)]">Status: <strong className="capitalize">{expert.status.toLowerCase().replace("_", " ")}</strong>. Verification is carried out by our team against the documents you provide. It is free and cannot be purchased or upgraded through a plan.</p>
        <div className="mt-6"><CredentialsPanel kind={expert.kind} uploadsEnabled={isMediaUploadEnabled()} credentials={credentials.map((c) => ({ id: c.id, type: c.type, title: c.title, issuer: c.issuer, registrationNumber: c.registrationNumber, issuedYear: c.issuedYear, status: c.status, reviewNotes: c.reviewNotes, hasDocument: Boolean(c.documentAssetId) }))} /></div>
        {["DRAFT", "REJECTED"].includes(expert.status) && <div className="mt-6"><SubmitForReview /></div>}
      </section>
      <section className="grid gap-6 sm:grid-cols-[9rem_1fr] sm:items-end">
        <ExpertPortrait name={expert.displayName} photoUrl={expert.photoUrl} className="w-32" />
        <PhotoUpload enabled={isMediaUploadEnabled()} />
      </section>
      <section>
        <h2 className="t-heading">Details</h2>
        <div className="mt-6">
          <ExpertForm action={updateExpertProfile} submitLabel="Save profile" values={{ ...expert }} />
        </div>
      </section>
    </div>
  );
}
