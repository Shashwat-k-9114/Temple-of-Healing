import { prisma } from "@/lib/prisma";
import type { ToolSpec } from "@/lib/ai/providers";

/**
 * Tools the model may call. Every executor:
 *  - runs with the *server-derived* viewer id, never an id from the model;
 *  - accepts only validated, bounded arguments;
 *  - returns display cards (launchable from the conversation) plus a short
 *    text summary for the model. No tool can write data or spend money.
 */
export interface Card {
  type: "practice" | "technique" | "expert" | "journey" | "content";
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

export interface ToolResult {
  cards: Card[];
  summary: string;
}

const KINDS = ["MEDITATION", "BREATHING", "GROUNDING", "MOVEMENT", "RELAXATION", "MINDFULNESS", "SLEEP", "GRATITUDE", "REFLECTION", "SILENT"] as const;

export const TOOL_SPECS: ToolSpec[] = [
  {
    name: "suggest_practices",
    description: "Find low-risk guided practices in the Temple Sanctuary by kind and maximum length.",
    parameters: {
      type: "object",
      properties: { kind: { type: "string", enum: KINDS }, maxMinutes: { type: "integer", minimum: 1, maximum: 60 } },
    },
  },
  {
    name: "find_techniques",
    description: "Search the Temple Wisdom library of healing techniques by keyword. Returns evidence classification.",
    parameters: { type: "object", properties: { query: { type: "string", maxLength: 80 } }, required: ["query"] },
  },
  {
    name: "find_experts",
    description: "Find verified experts by speciality or profession keyword and optional language. Only verified profiles are returned.",
    parameters: { type: "object", properties: { query: { type: "string", maxLength: 80 }, language: { type: "string", maxLength: 30 }, clinicalOnly: { type: "boolean" } } },
  },
  {
    name: "suggest_journeys",
    description: "List structured multi-day wellbeing journeys, optionally by theme keyword.",
    parameters: { type: "object", properties: { theme: { type: "string", maxLength: 40 } } },
  },
];

export const JOURNAL_TOOL: ToolSpec = {
  name: "read_shared_journal",
  description: "Read the user's journal entries that THEY explicitly shared with Temple Guide (most recent first).",
  parameters: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 5 } } },
};

function str(v: unknown, max: number): string | undefined {
  return typeof v === "string" ? v.slice(0, max) : undefined;
}

export async function executeTool(name: string, args: Record<string, unknown>, viewerId: string, journalAllowed: boolean): Promise<ToolResult> {
  switch (name) {
    case "suggest_practices": {
      const kind = KINDS.includes(args.kind as (typeof KINDS)[number]) ? (args.kind as (typeof KINDS)[number]) : undefined;
      const maxMinutes = typeof args.maxMinutes === "number" ? Math.min(60, Math.max(1, args.maxMinutes)) : 30;
      const items = await prisma.practice.findMany({
        where: { published: true, ...(kind ? { kind } : {}), durationSec: { lte: maxMinutes * 60 } },
        orderBy: { durationSec: "asc" },
        take: 3,
      });
      return {
        cards: items.map((p) => ({ type: "practice", id: p.id, title: p.title, subtitle: `${Math.round(p.durationSec / 60)} min · ${p.kind.toLowerCase()}`, href: `/practice/${p.slug}` })),
        summary: items.map((p) => `${p.title} (${Math.round(p.durationSec / 60)} min): ${p.summary}`).join("\n") || "No matching practices.",
      };
    }
    case "find_techniques": {
      const q = str(args.query, 80) ?? "";
      const items = await prisma.technique.findMany({
        where: { publishState: "PUBLISHED", OR: [{ name: { contains: q, mode: "insensitive" } }, { overview: { contains: q, mode: "insensitive" } }] },
        take: 3,
      });
      return {
        cards: items.map((t) => ({ type: "technique", id: t.id, title: t.name, subtitle: t.evidenceLevel.toLowerCase(), href: `/library/${t.slug}` })),
        summary: items.map((t) => `${t.name} [evidence: ${t.evidenceLevel}]: ${t.overview.slice(0, 300)}`).join("\n") || "No matching techniques.",
      };
    }
    case "find_experts": {
      const q = str(args.query, 80);
      const language = str(args.language, 30);
      const items = await prisma.expertProfile.findMany({
        where: {
          status: "VERIFIED",
          ...(args.clinicalOnly === true ? { kind: "REGULATED_CLINICAL" } : {}),
          ...(q ? { OR: [{ profession: { contains: q, mode: "insensitive" } }, { specialisations: { hasSome: [q.toLowerCase()] } }, { headline: { contains: q, mode: "insensitive" } }] } : {}),
          ...(language ? { languages: { has: language } } : {}),
        },
        take: 3,
      });
      return {
        cards: items.map((e) => ({ type: "expert", id: e.id, title: e.displayName, subtitle: `${e.profession}${e.isDemo ? " · demonstration profile" : ""}`, href: `/experts/${e.slug}` })),
        summary: items.map((e) => `${e.displayName}, ${e.profession}${e.isDemo ? " (DEMONSTRATION profile, not a real practitioner)" : ""}`).join("\n") || "No verified experts match yet.",
      };
    }
    case "suggest_journeys": {
      const theme = str(args.theme, 40);
      const items = await prisma.journey.findMany({
        where: { published: true, ...(theme ? { OR: [{ theme: { contains: theme, mode: "insensitive" } }, { title: { contains: theme, mode: "insensitive" } }] } : {}) },
        include: { _count: { select: { days: true } } },
        take: 3,
      });
      return {
        cards: items.map((j) => ({ type: "journey", id: j.id, title: j.title, subtitle: `${j._count.days} days`, href: `/journeys/${j.slug}` })),
        summary: items.map((j) => `${j.title} (${j._count.days} days): ${j.subtitle}`).join("\n") || "No journeys found.",
      };
    }
    case "read_shared_journal": {
      if (!journalAllowed) return { cards: [], summary: "The user has not granted journal access." };
      const limit = typeof args.limit === "number" ? Math.min(5, Math.max(1, args.limit)) : 3;
      const entries = await prisma.journalEntry.findMany({
        where: { userId: viewerId, aiAccessible: true },
        orderBy: { entryDate: "desc" },
        take: limit,
        select: { entryDate: true, title: true, body: true, notes: true, mood: true, kind: true },
      });
      return {
        cards: [],
        summary:
          entries
            .map((e) => `${e.entryDate.toISOString().slice(0, 10)} (${e.kind.toLowerCase()}${e.mood ? `, mood ${e.mood}/5` : ""}): ${e.title ?? ""} ${(e.body ?? e.notes ?? "").slice(0, 500)}`)
            .join("\n") || "No shared entries.",
      };
    }
    default:
      return { cards: [], summary: "Unknown tool — refused." };
  }
}
