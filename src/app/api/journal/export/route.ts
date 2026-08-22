import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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
