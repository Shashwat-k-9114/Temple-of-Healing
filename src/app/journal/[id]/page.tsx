import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateJournalEntry } from "@/lib/actions/journal";
import { JournalEntryForm } from "@/components/journal-entry-form";
import { DeleteJournalEntryButton } from "@/components/delete-journal-entry-button";
import { isMediaUploadEnabled } from "@/lib/storage/media";
import { renderMarkdown } from "@/lib/markdown";
import { Container } from "@/components/ui/kit";

export const metadata: Metadata = { title: "Journal entry" };

export default async function JournalEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  if (!session) return null;

  const [entry, techniques, profile] = await Promise.all([
    prisma.journalEntry.findUnique({ where: { id }, include: { techniques: true, voiceAttachment: true, collection: true } }),
    prisma.technique.findMany({ where: { publishState: "PUBLISHED" }, orderBy: { name: "asc" }, select: { id: true, name: true, slug: true } }),
    prisma.userProfile.findUnique({ where: { userId: session.user.id }, select: { aiJournalAccess: true } }),
  ]);
  if (!entry || entry.userId !== session.user.id) notFound();
  const boundUpdate = updateJournalEntry.bind(null, entry.id);

  return (
    <Container width="text" className="pb-24 pt-10 md:pt-16">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Link href="/journal" className="t-eyebrow hover:underline">
            Journal entry
          </Link>
          <h1 className="t-title mt-3">{entry.title || entry.entryDate.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</h1>
          {entry.title && <p className="mt-1 text-sm text-[var(--atmo-muted)]">{entry.entryDate.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</p>}
        </div>
        <DeleteJournalEntryButton entryId={entry.id} />
      </div>

      {entry.body && <div className="prose-temple mt-8" dangerouslySetInnerHTML={{ __html: renderMarkdown(entry.body) }} />}

      {entry.voiceAttachment && (
        <div className="surface mt-6 p-4">
          <p className="label">Voice note</p>
          <audio controls src={`/api/media/${entry.voiceAttachment.id}`} className="w-full" />
        </div>
      )}

      <details className="mt-10 border-t hairline pt-6" open={!entry.body}>
        <summary className="cursor-pointer font-display text-xl">Edit entry</summary>
        <div className="mt-6">
          <JournalEntryForm
            action={boundUpdate}
            techniqueOptions={techniques}
            submitLabel="Save changes"
            guideAccessEnabled={Boolean(profile?.aiJournalAccess)}
            initialValues={{
              entryDate: entry.entryDate.toISOString(),
              kind: entry.kind,
              title: entry.title,
              body: entry.body,
              mood: entry.mood,
              tags: entry.tags,
              aiAccessible: entry.aiAccessible,
              collectionName: entry.collection?.name ?? null,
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
      </details>
    </Container>
  );
}
