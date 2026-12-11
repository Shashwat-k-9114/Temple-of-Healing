import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export const REASONS = [
  ["stress", "Everyday stress"],
  ["sleep", "Better rest and sleep"],
  ["focus", "Focus and clarity"],
  ["emotions", "Understanding my emotions"],
  ["body", "Feeling at home in my body"],
  ["difficult_time", "Getting through a difficult time"],
  ["traditions", "Curiosity about India's healing traditions"],
  ["spiritual", "Spiritual exploration"],
  ["expert", "Finding a qualified professional"],
] as const;

export const APPROACHES = [
  ["scientific", "Scientific", "Show me what research does and doesn't support."],
  ["traditional", "Traditional", "I value ancient knowledge, described accurately."],
  ["spiritual", "Spiritual", "Contemplative language is welcome."],
  ["secular", "Secular", "Keep it practical and non-religious."],
  ["open", "Open to all", "A little of everything."],
] as const;

export const PrefsSchema = z.object({
  reasons: z.array(z.string().max(30)).max(9).default([]),
  mood: z.number().int().min(1).max(5).optional(),
  minutes: z.number().int().min(1).max(60).optional(),
  approach: z.enum(["scientific", "traditional", "spiritual", "secular", "open"]).optional(),
  familiarity: z.enum(["new", "some", "experienced"]).optional(),
  language: z.enum(["en", "hi"]).default("en"),
  reducedMotion: z.boolean().default(false),
  textFirst: z.boolean().default(false),
});
export type Prefs = z.infer<typeof PrefsSchema>;

export const PREFS_COOKIE = "toh_prefs";

export function decodePrefs(raw: string | undefined): Prefs | null {
  if (!raw) return null;
  try {
    return PrefsSchema.parse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8")));
  } catch {
    return null;
  }
}

export function encodePrefs(p: Prefs): string {
  return Buffer.from(JSON.stringify(p), "utf8").toString("base64url");
}

/** Signed-in: the profile is the source of truth. Anonymous: the cookie. */
export async function getPrefs(userId?: string | null): Promise<{ prefs: Prefs | null; onboarded: boolean }> {
  if (userId) {
    const p = await prisma.userProfile.findUnique({ where: { userId } });
    if (p?.onboardedAt) {
      return {
        onboarded: true,
        prefs: {
          reasons: p.reasons,
          minutes: p.dailyMinutes ?? undefined,
          approach: (p.approach as Prefs["approach"]) ?? undefined,
          familiarity: (p.familiarity as Prefs["familiarity"]) ?? undefined,
          language: (p.language as "en" | "hi") ?? "en",
          reducedMotion: p.reducedMotion,
          textFirst: false,
        },
      };
    }
  }
  const store = await cookies();
  const prefs = decodePrefs(store.get(PREFS_COOKIE)?.value);
  return { prefs, onboarded: Boolean(prefs) };
}
