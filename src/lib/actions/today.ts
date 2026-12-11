"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getViewer, requireViewer } from "@/lib/authz";
import { enforceRateLimit } from "@/lib/rate-limit";
import { PrefsSchema, PREFS_COOKIE, encodePrefs, decodePrefs, type Prefs } from "@/lib/today/prefs";
import type { FavoriteKind } from "@prisma/client";

async function persistPrefs(userId: string, p: Prefs) {
  await prisma.userProfile.upsert({
    where: { userId },
    create: {
      userId,
      onboardedAt: new Date(),
      reasons: p.reasons,
      dailyMinutes: p.minutes ?? null,
      approach: p.approach ?? null,
      familiarity: p.familiarity ?? null,
      language: p.language,
      reducedMotion: p.reducedMotion,
    },
    update: {
      onboardedAt: new Date(),
      reasons: p.reasons,
      dailyMinutes: p.minutes ?? null,
      approach: p.approach ?? null,
      familiarity: p.familiarity ?? null,
      language: p.language,
      reducedMotion: p.reducedMotion,
    },
  });
}

export async function saveOnboarding(input: unknown) {
  const prefs = PrefsSchema.parse(input);
  const store = await cookies();
  // The mood answer is used for today's suggestions only; it is stored as a check-in for signed-in users, never in the cookie.
  const { mood, ...rest } = prefs;
  store.set(PREFS_COOKIE, encodePrefs(rest as Prefs), { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true });
  store.set("toh_lang", prefs.language, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  const viewer = await getViewer();
  if (viewer) {
    await persistPrefs(viewer.id, prefs);
    if (mood) await prisma.moodCheckIn.create({ data: { userId: viewer.id, mood } });
  }
  revalidatePath("/today");
  return { ok: true };
}

/** Called after sign-in: moves anonymous onboarding answers into the profile once. */
export async function adoptAnonymousPrefs() {
  const viewer = await getViewer();
  if (!viewer) return;
  const store = await cookies();
  const prefs = decodePrefs(store.get(PREFS_COOKIE)?.value);
  if (!prefs) return;
  const existing = await prisma.userProfile.findUnique({ where: { userId: viewer.id }, select: { onboardedAt: true } });
  if (!existing?.onboardedAt) await persistPrefs(viewer.id, prefs);
}

const CheckInSchema = z.object({ mood: z.coerce.number().int().min(1).max(5), energy: z.coerce.number().int().min(1).max(5).optional(), note: z.string().trim().max(500).optional() });

export async function saveCheckIn(formData: FormData) {
  const viewer = await requireViewer();
  enforceRateLimit(`checkin:${viewer.id}`, 30, 60 * 60_000);
  const data = CheckInSchema.parse({
    mood: formData.get("mood"),
    energy: formData.get("energy") || undefined,
    note: formData.get("note") || undefined,
  });
  await prisma.moodCheckIn.create({ data: { userId: viewer.id, ...data } });
  revalidatePath("/today");
  revalidatePath("/you");
}

export async function deleteCheckIn(id: string) {
  const viewer = await requireViewer();
  await prisma.moodCheckIn.deleteMany({ where: { id, userId: viewer.id } });
  revalidatePath("/you");
}

const KINDS: FavoriteKind[] = ["PRACTICE", "TECHNIQUE", "CONTENT", "JOURNEY", "COURSE", "EXPERT", "EVENT"];

export async function toggleFavorite(kind: string, refId: string) {
  const viewer = await requireViewer();
  if (!KINDS.includes(kind as FavoriteKind)) throw new Error("Invalid kind");
  enforceRateLimit(`favorite:${viewer.id}`, 120, 60 * 60_000);
  const key = { userId_kind_refId: { userId: viewer.id, kind: kind as FavoriteKind, refId } };
  const existing = await prisma.favorite.findUnique({ where: key });
  if (existing) {
    await prisma.favorite.delete({ where: { id: existing.id } });
    return { saved: false };
  }
  await prisma.favorite.create({ data: { userId: viewer.id, kind: kind as FavoriteKind, refId } });
  revalidatePath("/you");
  return { saved: true };
}

export async function setAtmospherePreference(pref: "auto" | "light") {
  const store = await cookies();
  if (pref === "light") store.set("toh_atmo", "light", { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  else store.delete("toh_atmo");
  revalidatePath("/", "layout");
}

const SettingsSchema = PrefsSchema.extend({ atmosphere: z.enum(["auto", "light"]).default("auto") });

export async function updatePreferences(formData: FormData) {
  const viewer = await requireViewer();
  const data = SettingsSchema.parse({
    reasons: formData.getAll("reasons").map(String),
    minutes: formData.get("minutes") ? Number(formData.get("minutes")) : undefined,
    approach: formData.get("approach") || undefined,
    familiarity: formData.get("familiarity") || undefined,
    language: formData.get("language") || "en",
    reducedMotion: formData.get("reducedMotion") === "on",
    textFirst: formData.get("textFirst") === "on",
    atmosphere: formData.get("atmosphere") || "auto",
  });
  const { atmosphere, ...prefs } = data;
  await persistPrefs(viewer.id, prefs);
  const store = await cookies();
  store.set(PREFS_COOKIE, encodePrefs(prefs), { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true });
  store.set("toh_lang", prefs.language, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  if (atmosphere === "light") store.set("toh_atmo", "light", { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  else store.delete("toh_atmo");
  revalidatePath("/", "layout");
}
