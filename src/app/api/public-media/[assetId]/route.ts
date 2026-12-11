import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { readLocalMedia, readBlobMedia } from "@/lib/storage/media";

/** Serves ONLY asset kinds that are public by design (expert photos, published content media). */
const PUBLIC_KINDS = new Set(["EXPERT_PHOTO", "CONTENT_THUMBNAIL", "CONTENT_MEDIA"]);

export async function GET(_req: Request, { params }: { params: Promise<{ assetId: string }> }) {
  const { assetId } = await params;
  const asset = await prisma.mediaAsset.findUnique({ where: { id: assetId } });
  if (!asset || !PUBLIC_KINDS.has(asset.kind)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const buffer = asset.adapter === "BLOB" ? await readBlobMedia(asset.storagePath) : readLocalMedia(asset.storagePath);
  if (!buffer) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return new NextResponse(new Uint8Array(buffer), {
    headers: { "Content-Type": asset.mimeType, "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" },
  });
}
