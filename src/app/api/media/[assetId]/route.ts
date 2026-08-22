import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readLocalMedia } from "@/lib/storage/media";

export async function GET(_req: Request, { params }: { params: Promise<{ assetId: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { assetId } = await params;
  const asset = await prisma.mediaAsset.findUnique({ where: { id: assetId } });
  if (!asset || asset.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (asset.adapter === "BLOB") {
    return NextResponse.redirect(asset.storagePath);
  }

  const buffer = readLocalMedia(asset.storagePath);
  if (!buffer) return NextResponse.json({ error: "File missing" }, { status: 404 });

  return new NextResponse(new Uint8Array(buffer), {
    headers: { "Content-Type": asset.mimeType, "Cache-Control": "private, max-age=0, no-store" },
  });
}
