import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { Container } from "@/components/ui/kit";
import { PrivacyControls } from "./privacy-controls";

export const metadata: Metadata = { title: "Privacy & data" };

export default async function PrivacyPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in?callbackUrl=/you/privacy");
  const [profile, memories, shared, conversations, consents] = await Promise.all([
    prisma.userProfile.findUnique({ where: { userId: viewer.id } }),
    prisma.aiMemory.findMany({ where: { userId: viewer.id }, orderBy: { createdAt: "desc" } }),
    prisma.journalEntry.count({ where: { userId: viewer.id, aiAccessible: true } }),
    prisma.aiConversation.count({ where: { userId: viewer.id } }),
    prisma.consentRecord.findMany({ where: { userId: viewer.id }, orderBy: { grantedAt: "desc" }, take: 20 }),
  ]);
  return (
    <Container width="text" className="pb-24 pt-10 md:pt-16">
      <Link href="/you" className="t-eyebrow hover:underline">
        You
      </Link>
      <h1 className="t-title mt-3">Privacy &amp; data</h1>
      <div className="mt-6 space-y-3 text-[0.98rem] leading-relaxed text-[var(--atmo-muted)]">
        <p>Your journal, check-ins, practice history and Guide conversations are private. They are never part of a public profile, a community feed, an expert&apos;s dashboard, or advertising — and no member of staff has a permission that lets them read them.</p>
      </div>
      <div className="mt-10">
        <PrivacyControls journalAccess={Boolean(profile?.aiJournalAccess)} memoryOn={Boolean(profile?.aiMemoryEnabled)} memories={memories.map((m) => ({ id: m.id, content: m.content }))} sharedCount={shared} conversationCount={conversations} />
      </div>
      {consents.length > 0 && (
        <section className="mt-12">
          <h2 className="t-heading">Consent history</h2>
          <ul className="mt-4 space-y-1 text-sm text-[var(--atmo-muted)]">
            {consents.map((c) => (
              <li key={c.id}>
                {c.grantedAt.toLocaleString("en-IN")} — {c.type.toLowerCase().replace(/_/g, " ")}: {c.granted && !c.revokedAt ? "granted" : "withdrawn"}
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-12 text-sm">
        To delete your whole account, go to{" "}
        <Link href="/settings" className="underline">
          Account
        </Link>
        .
      </p>
    </Container>
  );
}
