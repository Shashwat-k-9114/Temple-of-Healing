import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

const { mockAuth } = vi.hoisted(() => ({ mockAuth: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: mockAuth }));

import { prisma } from "@/lib/prisma";
import { setPathItemStatus, removePathItem, updatePathItemDetails, reorderPathItems } from "@/lib/actions/path-items";
import { deleteJournalEntry, updateJournalEntry } from "@/lib/actions/journal";
import { deleteReadingMedia } from "@/lib/actions/readings";
import { toggleTechniquePublishState, runContentImport } from "@/lib/actions/admin";
import { submitIntakeAndGetRecommendations } from "@/lib/actions/intake";

function sessionFor(userId: string, role: "USER" | "ADMIN" = "USER") {
  return { user: { id: userId, role, email: `${userId}@example.com`, name: userId, isDemoUser: false } };
}

/**
 * Integration tests against the real (local/CI) Postgres database, proving
 * that server actions enforce authorization themselves — not just the route
 * middleware — so a request that somehow bypasses the UI (a hand-crafted
 * request, a modified client, a stale bookmark) still can't touch another
 * user's data or an admin-only action while unauthenticated/unprivileged.
 */
describe("authorization: server actions enforce ownership and role, independent of the UI", () => {
  let userA: { id: string };
  let userB: { id: string };
  let technique: { id: string; slug: string };

  beforeAll(async () => {
    userA = await prisma.user.create({ data: { email: `authtest-a-${randomUUID()}@example.com`, name: "User A" } });
    userB = await prisma.user.create({ data: { email: `authtest-b-${randomUUID()}@example.com`, name: "User B" } });
    technique = await prisma.technique.findFirstOrThrow({ where: { publishState: "PUBLISHED" }, select: { id: true, slug: true } });
  });

  afterAll(async () => {
    await prisma.pathItem.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.journalEntryTechnique.deleteMany({ where: { journalEntry: { userId: { in: [userA.id, userB.id] } } } });
    await prisma.journalEntry.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.mediaAsset.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.recommendationReason.deleteMany({ where: { recommendationRun: { userId: { in: [userA.id, userB.id] } } } });
    await prisma.recommendationRun.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.guidedIntake.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });
  });

  beforeEach(() => {
    mockAuth.mockReset();
  });

  describe("PathItem: User B cannot read, edit, reorder, or delete User A's saved path", () => {
    beforeEach(async () => {
      mockAuth.mockResolvedValue(sessionFor(userA.id));
      await setPathItemStatus(technique.id, "PLANNED");
    });

    it("removePathItem as User B does not delete User A's row", async () => {
      mockAuth.mockResolvedValue(sessionFor(userB.id));
      await removePathItem(technique.id); // no-op for B: deleteMany scoped to {userId: B, techniqueId} matches nothing
      const stillThere = await prisma.pathItem.findUnique({
        where: { userId_techniqueId: { userId: userA.id, techniqueId: technique.id } },
      });
      expect(stillThere).not.toBeNull();
      expect(stillThere?.status).toBe("PLANNED");
    });

    it("updatePathItemDetails as User B rejects rather than editing User A's row", async () => {
      mockAuth.mockResolvedValue(sessionFor(userB.id));
      await expect(updatePathItemDetails(technique.id, { intention: "hijacked" })).rejects.toThrow();
      const untouched = await prisma.pathItem.findUnique({
        where: { userId_techniqueId: { userId: userA.id, techniqueId: technique.id } },
      });
      expect(untouched?.intention).not.toBe("hijacked");
    });

    it("reorderPathItems as User B cannot reorder using User A's techniqueId", async () => {
      mockAuth.mockResolvedValue(sessionFor(userB.id));
      await expect(reorderPathItems([technique.id])).rejects.toThrow();
    });

    it("setPathItemStatus requires authentication", async () => {
      mockAuth.mockResolvedValue(null);
      await expect(setPathItemStatus(technique.id, "TRIED")).rejects.toThrow(/signed in/i);
    });
  });

  describe("JournalEntry: User B cannot read, edit, or delete User A's entries", () => {
    let entryId: string;

    beforeEach(async () => {
      const entry = await prisma.journalEntry.create({
        data: { userId: userA.id, entryDate: new Date(), notes: "private note from A" },
      });
      entryId = entry.id;
    });

    it("deleteJournalEntry as User B is rejected and the entry survives", async () => {
      mockAuth.mockResolvedValue(sessionFor(userB.id));
      await expect(deleteJournalEntry(entryId)).rejects.toThrow(/not found/i);
      const stillThere = await prisma.journalEntry.findUnique({ where: { id: entryId } });
      expect(stillThere).not.toBeNull();
      expect(stillThere?.notes).toBe("private note from A");
    });

    it("updateJournalEntry as User B is rejected and the entry is unmodified", async () => {
      mockAuth.mockResolvedValue(sessionFor(userB.id));
      const formData = new FormData();
      formData.set("entryDate", new Date().toISOString());
      formData.set("notes", "hijacked by B");
      await expect(updateJournalEntry(entryId, formData)).rejects.toThrow(/not found/i);
      const unchanged = await prisma.journalEntry.findUnique({ where: { id: entryId } });
      expect(unchanged?.notes).toBe("private note from A");
    });

    it("deleteJournalEntry requires authentication", async () => {
      mockAuth.mockResolvedValue(null);
      await expect(deleteJournalEntry(entryId)).rejects.toThrow(/signed in/i);
    });
  });

  describe("MediaAsset: User B cannot delete User A's uploaded media", () => {
    let assetId: string;

    beforeEach(async () => {
      const asset = await prisma.mediaAsset.create({
        data: {
          userId: userA.id,
          kind: "FACE_REFERENCE",
          storagePath: `${userA.id}/does-not-need-to-exist-on-disk-for-this-test.png`,
          adapter: "LOCAL_DEV",
          mimeType: "image/png",
          byteSize: 10,
        },
      });
      assetId = asset.id;
    });

    it("deleteReadingMedia as User B is rejected and the row survives", async () => {
      mockAuth.mockResolvedValue(sessionFor(userB.id));
      await expect(deleteReadingMedia(assetId)).rejects.toThrow(/not found/i);
      const stillThere = await prisma.mediaAsset.findUnique({ where: { id: assetId } });
      expect(stillThere).not.toBeNull();
    });
  });

  describe("GuidedIntake: User B cannot hijack User A's in-progress intake via a client-supplied id", () => {
    let intakeId: string;

    beforeEach(async () => {
      const intake = await prisma.guidedIntake.create({
        data: { userId: userA.id, answers: { goals: ["stress-relief"] }, status: "IN_PROGRESS", currentStep: 3 },
      });
      intakeId = intake.id;
    });

    it("submitting with User A's intakeId while authenticated as User B never mutates User A's row", async () => {
      mockAuth.mockResolvedValue(sessionFor(userB.id));
      // The action redirects on success, which our mock turns into a thrown
      // "NEXT_REDIRECT:..." error — that's the expected happy path, not a
      // test failure; what we're proving is A's row is untouched afterward.
      await expect(
        submitIntakeAndGetRecommendations(intakeId, { goals: ["sleep"], cautionFlags: [], preferredCategories: [] })
      ).rejects.toThrow(/NEXT_REDIRECT/);

      const originalIntake = await prisma.guidedIntake.findUnique({ where: { id: intakeId } });
      expect(originalIntake?.userId).toBe(userA.id);
      expect(originalIntake?.status).toBe("IN_PROGRESS"); // not flipped to SUBMITTED by B's call
      expect(originalIntake?.answers).toEqual({ goals: ["stress-relief"] }); // not overwritten with B's answers

      // Clean up whatever fresh intake/run got created for User B.
      await prisma.recommendationReason.deleteMany({ where: { recommendationRun: { userId: userB.id } } });
      await prisma.recommendationRun.deleteMany({ where: { userId: userB.id } });
      await prisma.guidedIntake.deleteMany({ where: { userId: userB.id, id: { not: intakeId } } });
    });
  });

  describe("Admin actions: a signed-in non-admin cannot call them directly", () => {
    it("toggleTechniquePublishState rejects a non-admin session", async () => {
      mockAuth.mockResolvedValue(sessionFor(userA.id, "USER"));
      await expect(toggleTechniquePublishState(technique.id)).rejects.toThrow(/admin/i);
      const unchanged = await prisma.technique.findUniqueOrThrow({ where: { id: technique.id } });
      expect(unchanged.publishState).toBe("PUBLISHED");
    });

    it("toggleTechniquePublishState rejects an unauthenticated caller", async () => {
      mockAuth.mockResolvedValue(null);
      await expect(toggleTechniquePublishState(technique.id)).rejects.toThrow(/admin/i);
    });

    it("runContentImport rejects a non-admin session", async () => {
      mockAuth.mockResolvedValue(sessionFor(userA.id, "USER"));
      await expect(runContentImport()).rejects.toThrow(/admin/i);
    });

    it("runContentImport rejects an unauthenticated caller", async () => {
      mockAuth.mockResolvedValue(null);
      await expect(runContentImport()).rejects.toThrow(/admin/i);
    });
  });
});
