import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rate = checkRateLimit(`export:journal:${session.user.id}`, 20, 60 * 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many export requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(rate.retryAfterMs / 1000)) } }
    );
  }

  const entries = await prisma.journalEntry.findMany({
    where: { userId: session.user.id },
    orderBy: { entryDate: "desc" },
    include: { techniques: { include: { technique: { select: { name: true, slug: true } } } }, collection: { select: { name: true } } },
  });
  const [checkIns, sessions, reflections] = await Promise.all([
    prisma.moodCheckIn.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "desc" } }),
    prisma.practiceSession.findMany({ where: { userId: session.user.id }, include: { practice: { select: { title: true } } }, orderBy: { startedAt: "desc" } }),
    prisma.journeyDayCompletion.findMany({ where: { enrollment: { userId: session.user.id } }, include: { day: { select: { day: true, title: true, journey: { select: { title: true } } } } } }),
  ]);

  const exportData = entries.map((e) => ({
    date: e.entryDate.toISOString(),
    setting: e.setting,
    intention: e.intention,
    beforeFeeling: e.beforeFeeling,
    afterFeeling: e.afterFeeling,
    outcome: e.outcome,
    notes: e.notes,
    kind: e.kind,
    title: e.title,
    body: e.body,
    mood: e.mood,
    tags: e.tags,
    collection: e.collection?.name ?? null,
    sharedWithGuide: e.aiAccessible,
    techniques: e.techniques.map((t) => ({ name: t.technique.name, slug: t.technique.slug })),
  }));
  const full = {
    exportedAt: new Date().toISOString(),
    entries: exportData,
    checkIns: checkIns.map((c) => ({ at: c.createdAt.toISOString(), mood: c.mood, energy: c.energy, note: c.note })),
    practiceSessions: sessions.map((s) => ({ practice: s.practice.title, startedAt: s.startedAt.toISOString(), completed: Boolean(s.completedAt), seconds: s.secondsPracticed, helpfulness: s.helpfulness })),
    journeyReflections: reflections.map((r) => ({ journey: r.day.journey.title, day: r.day.day, title: r.day.title, reflection: r.reflection, completedAt: r.completedAt.toISOString() })),
  };

  return new NextResponse(JSON.stringify(full, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="temple-of-healing-journal-export.json"`,
    },
  });
}
