import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";

const LOCAL_STORAGE_ROOT = path.join(process.cwd(), ".local-storage");
const TEST_USER_ID = "testuser0000000000000001";

function makeFile(name: string, type: string, bytes: number[] | Buffer): File {
  const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  return new File([new Uint8Array(buffer)], name, { type });
}

const PNG_HEADER = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0];
const JPEG_HEADER = [0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0];

describe("media storage: production-vs-local safety", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("treats itself as available in a non-production runtime even without a blob token", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    vi.resetModules();
    const media = await import("../media");
    expect(media.isProductionRuntime()).toBe(false);
    expect(media.isMediaUploadEnabled()).toBe(true);
    expect(() => media.assertMediaStorageAvailable()).not.toThrow();
  });

  it("refuses uploads in production without a configured blob token", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    vi.resetModules();
    const media = await import("../media");
    expect(media.isProductionRuntime()).toBe(true);
    expect(media.hasBlobStorage()).toBe(false);
    expect(media.isMediaUploadEnabled()).toBe(false);
    expect(() => media.assertMediaStorageAvailable()).toThrow(media.MediaStorageNotConfiguredError);
  });

  it("storeMedia throws MediaStorageNotConfiguredError in production with no blob token, before touching disk", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    vi.resetModules();
    const media = await import("../media");
    const file = makeFile("photo.png", "image/png", PNG_HEADER);
    await expect(media.storeMedia(TEST_USER_ID, file)).rejects.toThrow(media.MediaStorageNotConfiguredError);
    expect(existsSync(path.join(LOCAL_STORAGE_ROOT, TEST_USER_ID))).toBe(false);
  });

  it("allows local storage when a production runtime DOES have a blob token configured (would use Blob, not disk)", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "fake-token-for-availability-check-only");
    vi.resetModules();
    const media = await import("../media");
    expect(media.isMediaUploadEnabled()).toBe(true);
    expect(() => media.assertMediaStorageAvailable()).not.toThrow();
  });
});

describe("media storage: upload validation (development runtime, local adapter)", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(path.join(LOCAL_STORAGE_ROOT, TEST_USER_ID), { recursive: true, force: true });
  });

  it("rejects a disallowed MIME type", async () => {
    const { storeMedia } = await import("../media");
    const file = makeFile("script.sh", "application/x-sh", [1, 2, 3]);
    await expect(storeMedia(TEST_USER_ID, file)).rejects.toThrow(/Unsupported file type/);
  });

  it("rejects a file over the size limit", async () => {
    const { storeMedia, MAX_UPLOAD_BYTES } = await import("../media");
    const big = Buffer.alloc(MAX_UPLOAD_BYTES + 1, 1);
    const file = makeFile("big.png", "image/png", big);
    await expect(storeMedia(TEST_USER_ID, file)).rejects.toThrow(/too large/);
  });

  it("rejects an empty file", async () => {
    const { storeMedia } = await import("../media");
    const file = makeFile("empty.png", "image/png", []);
    await expect(storeMedia(TEST_USER_ID, file)).rejects.toThrow(/Empty file/);
  });

  it("rejects content whose magic bytes don't match the declared image MIME type", async () => {
    const { storeMedia } = await import("../media");
    // Declares PNG but the bytes are a JPEG signature.
    const file = makeFile("fake.png", "image/png", JPEG_HEADER);
    await expect(storeMedia(TEST_USER_ID, file)).rejects.toThrow(/do not match the declared file type/);
  });

  it("accepts a genuine PNG and stores it with a server-generated filename, ignoring the client filename", async () => {
    const { storeMedia } = await import("../media");
    const file = makeFile("../../etc/passwd.png", "image/png", PNG_HEADER);
    const result = await storeMedia(TEST_USER_ID, file);
    expect(result.adapter).toBe("LOCAL_DEV");
    // Never trusts the client-supplied name/path — server-generated uuid.ext only.
    expect(result.storagePath).toMatch(new RegExp(`^${TEST_USER_ID}/[0-9a-f-]+\\.png$`));
    expect(existsSync(path.join(LOCAL_STORAGE_ROOT, result.storagePath))).toBe(true);
  });

  it("rejects a malformed userId rather than using it in a path", async () => {
    const { storeMedia } = await import("../media");
    const file = makeFile("photo.png", "image/png", PNG_HEADER);
    await expect(storeMedia("../../escape", file)).rejects.toThrow(/Invalid userId/);
  });
});

describe("media storage: local path traversal guards", () => {
  it("readLocalMedia refuses to read outside the local storage root", async () => {
    const { readLocalMedia } = await import("../media");
    expect(readLocalMedia("../../../etc/passwd")).toBeNull();
  });

  it("deleteLocalMedia refuses to delete outside the local storage root", async () => {
    const { deleteLocalMedia } = await import("../media");
    // Should not throw, and should not attempt to touch anything outside the root.
    expect(() => deleteLocalMedia("../../../etc/passwd")).not.toThrow();
  });
});
