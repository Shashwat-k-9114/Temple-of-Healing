import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadReadingMedia } from "@/lib/actions/readings";
import { ReadingUploadForm } from "@/components/reading-upload-form";
import { DeleteReadingButton } from "@/components/delete-reading-button";
import { isMediaUploadEnabled } from "@/lib/storage/media";

export const metadata: Metadata = { title: "Readings" };

const SECTIONS = [
  {
    kind: "VOICE_REFERENCE" as const,
    title: "Voice reference",
    accept: "audio/*",
    description: "An optional voice note you can keep alongside your journal.",
  },
  {
    kind: "FACE_REFERENCE" as const,
    title: "Face reference",
    accept: "image/*",
    description: "A private photo, kept as personal reference only.",
  },
  {
    kind: "PALM_REFERENCE" as const,
    title: "Palm reference",
    accept: "image/*",
    description: "A private photo, kept as personal reference only.",
  },
];

export default async function ReadingsPage() {
  const session = await auth();
  if (!session) return null;

  // Never silently fall back to ephemeral local disk in production: if this
  // is a production runtime and no durable storage (BLOB_READ_WRITE_TOKEN)
  // is configured, disable uploads entirely rather than accept a file that
  // storeMedia() would refuse anyway — see src/lib/storage/media.ts.
  const storageAvailable = isMediaUploadEnabled();

  const assets = await prisma.mediaAsset.findMany({
    where: { userId: session.user.id, kind: { in: ["VOICE_REFERENCE", "FACE_REFERENCE", "PALM_REFERENCE"] } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass-600">Optional &amp; private</p>
      <h1 className="mt-2 font-display text-3xl text-ink-900">Personal readings</h1>
      <p className="mt-3 text-ink-500">
        This is a private area for optional voice, face, or palm reference material — entirely opt-in. No analysis provider is configured
        for this deployment, so nothing you upload here is analyzed, scored, or interpreted. It is stored as personal reference material
        only, visible to no one but you, and you can delete it at any time.
      </p>

      {!storageAvailable && (
        <div role="alert" className="mt-6 rounded-md border border-ember-500 bg-ember-500/10 p-4 text-sm text-ember-600">
          Uploads are temporarily unavailable on this deployment: no durable storage is configured. Existing files below are unaffected.
          Please try again later, or contact the site operator if this persists.
        </div>
      )}

      <div className="mt-8 space-y-8">
        {SECTIONS.map((section) => {
          const boundAction = uploadReadingMedia.bind(null, section.kind);
          const sectionAssets = assets.filter((a) => a.kind === section.kind);
          return (
            <section key={section.kind}>
              <h2 className="font-display text-xl text-ink-900">{section.title}</h2>
              <p className="text-sm text-ink-500">{section.description}</p>

              {sectionAssets.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {sectionAssets.map((asset) => (
                    <li
                      key={asset.id}
                      className="flex items-center justify-between rounded-md border border-[var(--color-line)] bg-parchment-50 p-3"
                    >
                      <div className="flex items-center gap-3">
                        {asset.mimeType.startsWith("image/") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={`/api/media/${asset.id}`} alt="" className="h-12 w-12 rounded object-cover" />
                        ) : (
                          <audio controls src={`/api/media/${asset.id}`} className="h-8" />
                        )}
                        <span className="text-sm text-ink-500">{asset.createdAt.toLocaleDateString()}</span>
                      </div>
                      <DeleteReadingButton assetId={asset.id} />
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-3">
                {storageAvailable ? (
                  <ReadingUploadForm action={boundAction} accept={section.accept} label={section.title.toLowerCase()} />
                ) : (
                  <p className="text-sm text-ink-400">Upload disabled — see notice above.</p>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
