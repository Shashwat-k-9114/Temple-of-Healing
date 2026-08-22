import { mkdirSync, writeFileSync, readFileSync, unlinkSync, existsSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

/**
 * Media storage provider interface. Two implementations:
 *  - Local dev adapter: writes under .local-storage/ (outside public/, never
 *    served directly — only through the ownership-checked /api/media route).
 *  - Vercel Blob adapter: used automatically when BLOB_READ_WRITE_TOKEN is
 *    set, for direct-to-storage uploads in production.
 * Both are intentionally small and swappable; nothing above this layer
 * knows which one is active.
 */

const LOCAL_STORAGE_ROOT = path.join(process.cwd(), ".local-storage");

export const ALLOWED_MEDIA_TYPES = new Set([
  "audio/mpeg",
  "audio/wav",
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

export function hasBlobStorage(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export interface StoredMedia {
  storagePath: string; // adapter-specific: local file path fragment, or blob URL
  adapter: "LOCAL_DEV" | "BLOB";
}

export async function storeMedia(userId: string, file: File): Promise<StoredMedia> {
  if (!ALLOWED_MEDIA_TYPES.has(file.type)) {
    throw new Error(`Unsupported file type: ${file.type}`);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`File too large: max ${MAX_UPLOAD_BYTES / (1024 * 1024)}MB`);
  }

  const ext = file.name.includes(".") ? file.name.split(".").pop() : "bin";
  const filename = `${randomUUID()}.${ext}`;

  if (hasBlobStorage()) {
    const { put } = await import("@vercel/blob");
    const buffer = Buffer.from(await file.arrayBuffer());
    const blob = await put(`media/${userId}/${filename}`, buffer, {
      access: "public",
      contentType: file.type,
      addRandomSuffix: false,
    });
    return { storagePath: blob.url, adapter: "BLOB" };
  }

  const userDir = path.join(LOCAL_STORAGE_ROOT, userId);
  mkdirSync(userDir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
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

export async function deleteBlobMedia(url: string): Promise<void> {
  const { del } = await import("@vercel/blob");
  await del(url);
}
