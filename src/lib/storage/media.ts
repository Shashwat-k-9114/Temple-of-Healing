import { mkdirSync, writeFileSync, readFileSync, unlinkSync, existsSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

/**
 * Media storage provider. Two implementations, selected automatically:
 *
 *  - Local dev/test adapter: writes under .local-storage/ (outside public/,
 *    never served directly — only through the ownership-checked
 *    /api/media route, which streams bytes back rather than redirecting).
 *    Ephemeral by design: fine for local development and CI, and the ONLY
 *    adapter ever used there.
 *  - Vercel Blob adapter: used automatically when BLOB_READ_WRITE_TOKEN is
 *    set, for durable storage in production.
 *
 * Production safety: if this process is running with NODE_ENV=production
 * and no BLOB_READ_WRITE_TOKEN is configured, storeMedia() refuses to write
 * to local disk (which would silently vanish on the next deploy/restart in
 * a serverless environment) and throws MediaStorageNotConfiguredError
 * instead. Callers must surface this as a clear "uploads are temporarily
 * unavailable" error — never as a false success.
 */

const LOCAL_STORAGE_ROOT = path.join(process.cwd(), ".local-storage");

// MIME type is validated from the browser-supplied File object, but the
// *file extension* used in the storage key is never taken from the
// client-supplied filename (which is attacker-controlled) — it's looked up
// from this fixed allowlist instead, so a filename like "shell.php.mp3"
// can't smuggle an unexpected extension into the object key.
const MIME_EXTENSIONS: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/webm": "weba",
  "audio/mp4": "m4a",
  "audio/ogg": "ogg",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

/** MediaRecorder reports types like "audio/webm;codecs=opus"; compare on the base type. */
export function baseMimeType(type: string): string {
  return type.split(";")[0].trim().toLowerCase();
}

export const ALLOWED_MEDIA_TYPES = new Set(Object.keys(MIME_EXTENSIONS));

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

export class MediaStorageNotConfiguredError extends Error {
  constructor() {
    super(
      "Media storage is not configured for this deployment (BLOB_READ_WRITE_TOKEN is unset in a production " +
        "environment). Uploads are disabled until durable storage is configured — see README#local-versus-" +
        "production-storage."
    );
    this.name = "MediaStorageNotConfiguredError";
  }
}

export function hasBlobStorage(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

/** True when running as a built production server (`next build && next start`), not `next dev` or tests. */
export function isProductionRuntime(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * Throws MediaStorageNotConfiguredError if this is a production runtime
 * without durable storage configured. Exported so callers (e.g. the
 * readings/journal server actions) can check *before* even accepting a
 * file, and so the UI can hide/disable the upload control instead of
 * letting a user attempt an upload that will only fail.
 */
export function assertMediaStorageAvailable(): void {
  if (isProductionRuntime() && !hasBlobStorage()) {
    throw new MediaStorageNotConfiguredError();
  }
}

/** For UI: whether uploads should be offered at all in this deployment. */
export function isMediaUploadEnabled(): boolean {
  return !isProductionRuntime() || hasBlobStorage();
}

/**
 * Best-effort magic-byte check for the image types (where a short, stable
 * signature exists). Audio containers are more varied and less reliably
 * sniffable this cheaply, so — "where practical" — only images are checked;
 * every type still has its declared MIME type validated against the
 * allowlist above regardless.
 */
function verifyMagicBytesMatchDeclaredType(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return true; // too small to sniff meaningfully; don't false-reject
  const bytes = buffer;
  switch (mimeType) {
    case "image/png":
      return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    case "image/jpeg":
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "image/webp":
      return bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
    case "application/pdf":
      return bytes.toString("ascii", 0, 5) === "%PDF-";
    default:
      return true; // no cheap, reliable signature for this type — skip rather than false-reject
  }
}

export interface StoredMedia {
  storagePath: string; // adapter-specific: local file path fragment, or the blob's storage key/URL
  adapter: "LOCAL_DEV" | "BLOB";
}

export async function storeMedia(userId: string, file: File): Promise<StoredMedia> {
  assertMediaStorageAvailable();

  if (!/^[a-z0-9]+$/i.test(userId)) {
    throw new Error("Invalid userId for media storage.");
  }
  const type = baseMimeType(file.type);
  if (!ALLOWED_MEDIA_TYPES.has(type)) {
    throw new Error(`Unsupported file type: ${file.type}`);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`File too large: max ${MAX_UPLOAD_BYTES / (1024 * 1024)}MB`);
  }
  if (file.size === 0) {
    throw new Error("Empty file.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!verifyMagicBytesMatchDeclaredType(buffer, type)) {
    throw new Error("File contents do not match the declared file type.");
  }

  // Object key is fully server-generated: a random id plus an extension
  // from the fixed MIME allowlist. Nothing from the client-supplied
  // filename is used, so there's no path-traversal or extension-smuggling
  // surface via the filename.
  const filename = `${randomUUID()}.${MIME_EXTENSIONS[type]}`;

  if (hasBlobStorage()) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`media/${userId}/${filename}`, buffer, {
      access: "public",
      contentType: type,
      addRandomSuffix: false,
    });
    // The blob's public URL is never handed to the browser directly — see
    // /api/media/[assetId], which fetches and streams it server-side after
    // an ownership check, so "public" here means "not itself a security
    // boundary", not "reachable by end users without going through our app".
    return { storagePath: blob.url, adapter: "BLOB" };
  }

  const userDir = path.join(LOCAL_STORAGE_ROOT, userId);
  mkdirSync(userDir, { recursive: true });
  writeFileSync(path.join(userDir, filename), buffer);
  return { storagePath: `${userId}/${filename}`, adapter: "LOCAL_DEV" };
}

export function readLocalMedia(storagePath: string): Buffer | null {
  const fullPath = path.join(LOCAL_STORAGE_ROOT, storagePath);
  if (!fullPath.startsWith(LOCAL_STORAGE_ROOT)) return null; // path traversal guard
  if (!existsSync(fullPath)) return null;
  return readFileSync(fullPath);
}

export function deleteLocalMedia(storagePath: string): void {
  const fullPath = path.join(LOCAL_STORAGE_ROOT, storagePath);
  if (!fullPath.startsWith(LOCAL_STORAGE_ROOT)) return;
  if (existsSync(fullPath)) unlinkSync(fullPath);
}

/** Fetches a blob's bytes server-side so the direct storage URL is never exposed to the client. */
export async function readBlobMedia(url: string): Promise<Buffer | null> {
  const response = await fetch(url);
  if (!response.ok) return null;
  return Buffer.from(await response.arrayBuffer());
}

export async function deleteBlobMedia(url: string): Promise<void> {
  const { del } = await import("@vercel/blob");
  await del(url);
}
