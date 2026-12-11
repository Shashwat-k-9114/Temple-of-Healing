import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { getLang } from "@/lib/i18n/server";
import { guideStatus } from "@/lib/ai/pipeline";
import { CRISIS_RESOURCES } from "@/lib/ai/safety";
import { Container } from "@/components/ui/kit";
import { Mark } from "@/components/art/motifs";
import { GuideChat, type ChatMessage } from "./guide-chat";

export const metadata: Metadata = { title: "Temple Guide", description: "A careful AI companion for wellbeing — it never diagnoses, prescribes or promises." };
export const dynamic = "force-dynamic";

export default async function GuidePage({ searchParams }: { searchParams: Promise<{ c?: string; q?: string }> }) {
  const [{ c, q }, viewer, lang, status] = await Promise.all([searchParams, getViewer(), getLang(), guideStatus()]);

  if (!viewer) {
    return (
      <Container width="text" className="pb-24 pt-14 text-center md:pt-20">
        <Mark size={40} className="mx-auto text-[var(--atmo-accent)]" />
        <p className="t-eyebrow mt-8">Temple Guide</p>
        <h1 className="t-title mt-3">A careful companion for your wellbeing.</h1>
        <p className="t-lede mx-auto mt-5 max-w-lg">Ask about a tradition, find a practice for this moment, reflect on your day, or find the right person to talk to.</p>
        <ul className="mx-auto mt-10 max-w-md space-y-3 text-left text-[0.95rem]">
          {["It answers from Temple's reviewed library and cites its sources.", "It always separates tradition from scientific evidence.", "It never diagnoses, prescribes, or promises healing.", "It can't read your journal unless you choose, entry by entry."].map((t) => (
            <li key={t} className="flex gap-3">
              <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brass)]" />
              {t}
            </li>
          ))}
        </ul>
        <Link href="/sign-in?callbackUrl=/guide" className="btn btn-primary mt-10">
          Sign in to talk with the Guide
        </Link>
        <p className="mx-auto mt-10 max-w-md text-sm text-[var(--atmo-muted)]">If you&apos;re struggling right now, you don&apos;t need an account: Tele-MANAS is free and available 24×7 on 14416. In an emergency, call 112.</p>
      </Container>
    );
  }

  const conversations = await prisma.aiConversation.findMany({ where: { userId: viewer.id }, orderBy: { updatedAt: "desc" }, take: 30, select: { id: true, title: true, updatedAt: true } });
  const active = c ? await prisma.aiConversation.findFirst({ where: { id: c, userId: viewer.id }, include: { messages: { orderBy: { createdAt: "asc" } } } }) : null;
  const messages: ChatMessage[] = (active?.messages ?? [])
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({
      id: m.id,
      role: m.role as "user" | "assistant",
      content: m.content,
      citations: (m.citations as ChatMessage["citations"]) ?? [],
      cards: (m.cards as ChatMessage["cards"]) ?? [],
      crisis: ["crisis", "emergency"].includes((m.safety as { level?: string } | null)?.level ?? "") && m.role === "assistant",
    }));

  return (
    <GuideChat
      key={active?.id ?? "new"}
      conversations={conversations.map((x) => ({ id: x.id, title: x.title, updatedAt: x.updatedAt.toISOString() }))}
      activeId={active?.id ?? null}
      initialMessages={messages}
      language={lang}
      initialQuestion={q?.slice(0, 500) ?? ""}
      status={status}
      isAdmin={viewer.permissions.has("ai.configure")}
      resources={CRISIS_RESOURCES}
    />
  );
}
