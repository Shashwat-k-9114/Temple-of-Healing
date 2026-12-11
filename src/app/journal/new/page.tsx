import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createJournalEntry } from "@/lib/actions/journal";
import { JournalEntryForm, type JournalKindValue } from "@/components/journal-entry-form";
import { isMediaUploadEnabled } from "@/lib/storage/media";
import { Container } from "@/components/ui/kit";

export const metadata: Metadata = { title: "New journal entry" };

const KINDS = ["EXPERIENCE", "REFLECTION", "GRATITUDE", "FREE"];

export default async function NewJournalEntryPage({ searchParams }: { searchParams: Promise<{ technique?: string; kind?: string; prompt?: string; practice?: string }> }) {
  const session = await auth();
  if (!session) return null;
  const { technique: preselectedSlug, kind, prompt, practice } = await searchParams;
  const [techniques, profile, practiceRow] = await Promise.all([
    prisma.technique.findMany({ where: { publishState: "PUBLISHED" }, orderBy: { name: "asc" }, select: { id: true, name: true, slug: true } }),
    prisma.userProfile.findUnique({ where: { userId: session.user.id }, select: { aiJournalAccess: true } }),
    practice ? prisma.practice.findUnique({ where: { slug: practice }, select: { title: true } }) : null,
  ]);
  const preselected = preselectedSlug ? techniques.find((t) => t.slug === preselectedSlug) : undefined;
  const initialKind = (preselected ? "EXPERIENCE" : KINDS.includes(kind ?? "") ? kind : "EXPERIENCE") as JournalKindValue;
  const effectivePrompt = prompt?.slice(0, 300) ?? (practiceRow ? `After ${practiceRow.title}: what did you notice?` : undefined);

  return (
    <Container width="text" className="pb-24 pt-10 md:pt-16">
      <Link href="/journal" className="t-eyebrow hover:underline">
        Journal
      </Link>
      <h1 className="t-title mt-3">{initialKind === "EXPERIENCE" ? "Log an experience" : "A new entry"}</h1>
      <p className="mt-2 text-[var(--atmo-muted)]">This is private to you. Nothing here is shared or analysed unless you choose.</p>
      <div className="mt-10">
        <JournalEntryForm
          action={createJournalEntry}
          techniqueOptions={techniques}
          submitLabel="Save entry"
          prompt={effectivePrompt}
          guideAccessEnabled={Boolean(profile?.aiJournalAccess)}
          initialValues={{ entryDate: new Date().toISOString(), kind: initialKind, techniqueIds: preselected ? [preselected.id] : [], title: practiceRow ? practiceRow.title : undefined }}
          mediaUploadEnabled={isMediaUploadEnabled()}
        />
      </div>
    </Container>
  );
}
