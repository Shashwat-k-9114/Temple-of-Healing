import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readLocalMedia, readBlobMedia } from "@/lib/storage/media";
import { getViewer, audit } from "@/lib/authz";

export async function GET(_req: Request, { params }: { params: Promise<{ assetId: string }> }) {
  const session = await auth();
  // Same 401 regardless of whether the asset exists — don't let an
  // unauthenticated request distinguish "no session" from "exists but not
  // yours" by response shape.
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { assetId } = await params;
  const asset = await prisma.mediaAsset.findUnique({ where: { id: assetId } });
  // Deliberately identical response whether the asset never existed, was
  // deleted, or belongs to a different user — never reveal which case it is.
  let allowed = Boolean(asset && asset.userId === session.user.id);
  // Credential documents may also be opened by staff with the verification
  // permission (and only that permission); every such access is audited.
  // Expert photos are public by design and served elsewhere.
  if (asset && !allowed && asset.kind === "CREDENTIAL_DOCUMENT") {
    const viewer = await getViewer();
    if (viewer?.permissions.has("experts.verify")) {
      allowed = true;
      await audit(viewer.id, "credential_document.viewed", "MediaAsset", asset.id);
    }
  }
  if (!asset || !allowed) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Stream bytes through our own ownership-checked route in both cases —
  // never redirect to the underlying Blob URL, which would hand the
  // client a directly-fetchable link outside our access control.
  const buffer = asset.adapter === "BLOB" ? await readBlobMedia(asset.storagePath) : readLocalMedia(asset.storagePath);
  if (!buffer) return NextResponse.json({ error: "File missing" }, { status: 404 });

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": asset.mimeType,
      "Cache-Control": "private, max-age=0, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": asset.mimeType === "application/pdf" ? "attachment" : "inline",
    },
  });
}
