import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { reviewContent } from "@/lib/actions/content";
import { screenClaims } from "@/lib/moderation";
import { ContentEditor } from "@/components/studio/content-editor";
import { DistributionPanel } from "@/components/studio/distribution-panel";
import { Notice } from "@/components/ui/kit";
import { AdminTitle } from "../../ui";
import { ActionForm } from "../../actions-ui";

export const metadata = { title: "Admin · Review piece" };

export default async function AdminContentItem({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requirePagePermission("content.review");
  const { id } = await params;
  const c = await prisma.contentItem.findUnique({ where: { id }, include: { author: { select: { name: true } } } });
  if (!c) notFound();
  const flags = screenClaims(`${c.title}\n${c.summary}\n${c.body ?? ""}\n${c.transcript ?? ""}`);
  const needsTranscript = ["VIDEO", "SHORT", "PODCAST", "AUDIO", "SLEEP_STORY", "LIVE_RECORDING"].includes(c.type) && !c.transcript;
  return (
    <div className="space-y-12">
      <AdminTitle eyebrow="Temple Studios" title={c.title}><Link href={`/studios/${c.slug}`} className="btn btn-outline btn-sm">Preview</Link></AdminTitle>
      <section className="surface p-6">
        <h2 className="t-heading">Editorial decision</h2>
        <p className="mt-1 text-sm text-[var(--atmo-muted)]">Status: {c.status.toLowerCase().replace("_", " ")} · by {c.author.name} · rights: {c.rightsHolder} ({c.license}){c.rightsNotes ? ` — ${c.rightsNotes}` : ""}</p>
        <div className="mt-4 space-y-3">
          {flags.length > 0 && <Notice tone="danger" title="Screening flags">{flags.join(", ")} — check carefully before publishing.</Notice>}
          {needsTranscript && <Notice tone="caution">Audio/video without a transcript isn&apos;t accessible. Request one before publishing.</Notice>}
        </div>
        <ActionForm action={reviewContent} className="mt-4 space-y-3" success="Decision recorded; the author has been notified.">
          <input type="hidden" name="id" value={c.id} />
          <label className="label" htmlFor="notes">Notes to the author</label>
          <textarea id="notes" name="notes" className="field !min-h-20" defaultValue={c.reviewNotes ?? ""} />
          <div className="flex flex-wrap items-end gap-2">
            <button name="decision" value="publish" className="btn btn-primary btn-sm">Publish now</button>
            <span className="flex items-end gap-2"><label className="sr-only" htmlFor="publishAt">Publish at</label><input id="publishAt" name="publishAt" type="datetime-local" className="field !min-h-9 !w-auto text-sm" /><button name="decision" value="schedule" className="btn btn-outline btn-sm">Schedule</button></span>
            <button name="decision" value="changes" className="btn btn-outline btn-sm">Request changes</button>
            <button name="decision" value="archive" className="btn btn-danger btn-sm">Archive</button>
          </div>
        </ActionForm>
      </section>
      {viewer.permissions.has("content.edit") && (
        <section><h2 className="t-heading mb-6">Edit</h2><ContentEditor basePath="/admin/content" allowImprints={["temple_editorial", "temple_originals", "temple_moments", "temple_audio", "temple_talks", "temple_live"]} content={{ ...c, slides: (c.slides as { heading: string; text: string }[]) ?? undefined, chapters: (c.chapters as { at: number; title: string }[]) ?? undefined }} /></section>
      )}
      {c.status === "PUBLISHED" && viewer.permissions.has("distribution.manage") && <section><h2 className="t-heading mb-6">Distribution</h2><DistributionPanel contentId={c.id} canApprove /></section>}
    </div>
  );
}
