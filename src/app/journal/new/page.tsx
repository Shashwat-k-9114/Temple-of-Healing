import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createJournalEntry } from "@/lib/actions/journal";
import { JournalEntryForm } from "@/components/journal-entry-form";
import { isMediaUploadEnabled } from "@/lib/storage/media";

export const metadata: Metadata = { title: "New journal entry" };

export default async function NewJournalEntryPage({ searchParams }: { searchParams: Promise<{ technique?: string }> }) {
  const session = await auth();
  if (!session) return null;

  const { technique: preselectedSlug } = await searchParams;

  const techniques = await prisma.technique.findMany({
    where: { publishState: "PUBLISHED" },
    orderBy: { name: "asc" },
    select: { id: true, name: true, slug: true },
  });

  const preselected = preselectedSlug ? techniques.find((t) => t.slug === preselectedSlug) : undefined;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass-600">Experience journal</p>
      <h1 className="mt-2 font-display text-3xl text-ink-900">Log an experience</h1>
      <p className="mt-2 text-ink-500">This is private to you. Nothing here is shared or analyzed automatically.</p>

      <div className="mt-8">
        <JournalEntryForm
          action={createJournalEntry}
          techniqueOptions={techniques}
          submitLabel="Save entry"
          initialValues={preselected ? { entryDate: new Date().toISOString(), techniqueIds: [preselected.id] } : undefined}
          mediaUploadEnabled={isMediaUploadEnabled()}
        />
      </div>
    </div>
  );
}
