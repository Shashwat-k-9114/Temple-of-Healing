import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ContentEditor } from "@/components/studio/content-editor";
import { requireExpert } from "../../lib";

export const metadata = { title: "Edit piece" };

export default async function EditPiece({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { viewer } = await requireExpert();
  const c = await prisma.contentItem.findUnique({ where: { id } });
  if (!c || c.authorId !== viewer.id) notFound();
  return (
    <div>
      <Link href="/pro/studio" className="t-eyebrow hover:underline">Content</Link>
      <h1 className="t-title mt-2">{c.title}</h1>
      <p className="mt-2 text-sm"><Link href={`/studios/${c.slug}`} className="underline">Preview</Link>{c.status === "PUBLISHED" && <> · <Link href={`/pro/studio/${c.id}/distribute`} className="underline">Distribute</Link></>}</p>
      <div className="mt-8">
        <ContentEditor basePath="/pro/studio" allowImprints={["temple_talks", "temple_moments", "temple_audio", "temple_live"]} content={{ ...c, slides: (c.slides as { heading: string; text: string }[]) ?? undefined, chapters: (c.chapters as { at: number; title: string }[]) ?? undefined }} />
      </div>
    </div>
  );
}
