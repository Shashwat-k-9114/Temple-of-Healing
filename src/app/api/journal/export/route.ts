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
    include: { techniques: { include: { technique: { select: { name: true, slug: true } } } } },
  });

  const exportData = entries.map((e) => ({
    date: e.entryDate.toISOString(),
    setting: e.setting,
    intention: e.intention,
    beforeFeeling: e.beforeFeeling,
    afterFeeling: e.afterFeeling,
    outcome: e.outcome,
    notes: e.notes,
    techniques: e.techniques.map((t) => ({ name: t.technique.name, slug: t.technique.slug })),
  }));

  return new NextResponse(JSON.stringify(exportData, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="temple-of-healing-journal-export.json"`,
    },
  });
}
