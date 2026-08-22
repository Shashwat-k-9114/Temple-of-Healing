import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateJournalEntry } from "@/lib/actions/journal";
import { JournalEntryForm } from "@/components/journal-entry-form";
import { DeleteJournalEntryButton } from "@/components/delete-journal-entry-button";
import { isMediaUploadEnabled } from "@/lib/storage/media";

export const metadata: Metadata = { title: "Journal entry" };

export default async function JournalEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session) return null;

  const [entry, techniques] = await Promise.all([
    prisma.journalEntry.findUnique({
      where: { id },
      include: { techniques: true, voiceAttachment: true },
    }),
    prisma.technique.findMany({
      where: { publishState: "PUBLISHED" },
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  if (!entry || entry.userId !== session.user.id) notFound();

  const boundUpdate = updateJournalEntry.bind(null, entry.id);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass-600">Journal entry</p>
          <h1 className="mt-2 font-display text-3xl text-ink-900">{entry.entryDate.toLocaleDateString()}</h1>
        </div>
        <DeleteJournalEntryButton entryId={entry.id} />
      </div>

      {entry.voiceAttachment && (
        <div className="mt-4 rounded-md border border-[var(--color-line)] bg-parchment-50 p-3">
          <p className="mb-2 text-xs font-mono uppercase tracking-wide text-ink-400">Voice attachment</p>
          <audio controls src={`/api/media/${entry.voiceAttachment.id}`} className="w-full" />
        </div>
      )}

      <div className="mt-8">
        <JournalEntryForm
          action={boundUpdate}
          techniqueOptions={techniques}
          submitLabel="Save changes"
          initialValues={{
            entryDate: entry.entryDate.toISOString(),
            setting: entry.setting,
            intention: entry.intention,
            beforeFeeling: entry.beforeFeeling,
            afterFeeling: entry.afterFeeling,
            outcome: entry.outcome,
            notes: entry.notes,
            techniqueIds: entry.techniques.map((t) => t.techniqueId),
          }}
          mediaUploadEnabled={isMediaUploadEnabled()}
        />
      </div>
    </div>
  );
}
