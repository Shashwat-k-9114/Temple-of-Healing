import { prisma } from "@/lib/prisma";
import { sanitizeRetrieved } from "@/lib/ai/safety";
import { CENTRAL_DISCLAIMER } from "@content/schema/technique";

export interface RetrievedChunk {
  id: string; // citation id, e.g. "technique:abc123"
  title: string;
  href: string;
  content: string;
  sourceType: string;
}

const EVIDENCE_LABEL: Record<string, string> = {
  ESTABLISHED: "Research-supported for specific uses",
  EMERGING: "Emerging evidence",
  INCONCLUSIVE: "Inconclusive evidence",
  TRADITIONAL: "Traditional practice — not clinically established",
  UNSUPPORTED: "Therapeutic claims not supported by research",
};

/**
 * Rebuilds the reviewed knowledge base from published, editorially-owned
 * sources only (techniques, practices, journeys, published content). User
 * content (posts, journals) is never indexed here.
 */
export async function rebuildKnowledgeBase(): Promise<number> {
  const [techniques, practices, journeys, content] = await Promise.all([
    prisma.technique.findMany({ where: { publishState: "PUBLISHED" } }),
    prisma.practice.findMany({ where: { published: true } }),
    prisma.journey.findMany({ where: { published: true } }),
    prisma.contentItem.findMany({ where: { status: "PUBLISHED" } }),
  ]);
  const rows: { sourceType: string; sourceId: string; title: string; href: string; content: string }[] = [];
  for (const t of techniques) {
    const precautions = (t.precautions as string[]).join(" ");
    rows.push({
      sourceType: "technique",
      sourceId: t.id,
      title: t.name,
      href: `/library/${t.slug}`,
      content: [
        `Evidence classification: ${EVIDENCE_LABEL[t.evidenceLevel]}. ${CENTRAL_DISCLAIMER}`,
        t.evidenceSummary ?? "",
        `Origin: ${t.origin}`,
        t.overview,
        `How it is described as working (traditional view): ${t.howItWorks}`,
        `Duration: ${t.durationFrequency}`,
        `Precautions: ${precautions}`,
        t.supervisionRequired ? "Requires a qualified practitioner." : "",
      ].join("\n"),
    });
  }
  for (const p of practices) {
    rows.push({ sourceType: "practice", sourceId: p.id, title: p.title, href: `/practice/${p.slug}`, content: `${p.summary}\nDuration: ${Math.round(p.durationSec / 60)} minutes.\nSafety: ${p.safetyNote}` });
  }
  for (const j of journeys) {
    rows.push({ sourceType: "journey", sourceId: j.id, title: j.title, href: `/journeys/${j.slug}`, content: `${j.subtitle}\n${j.description}` });
  }
  for (const c of content) {
    rows.push({ sourceType: "content", sourceId: c.id, title: c.title, href: `/studios/${c.slug}`, content: `${c.summary}\n${(c.body ?? "").slice(0, 1800)}` });
  }
  await prisma.$transaction([
    prisma.knowledgeChunk.deleteMany({}),
    prisma.knowledgeChunk.createMany({ data: rows.map((r) => ({ ...r, reviewed: true })) }),
  ]);
  return rows.length;
}

/** Full-text retrieval over the reviewed knowledge base (Postgres websearch_to_tsquery). */
export async function retrieve(query: string, limit = 5, sourceTypes?: string[]): Promise<RetrievedChunk[]> {
  const q = query.slice(0, 300);
  const rows = await prisma.$queryRaw<{ id: string; sourceType: string; sourceId: string; title: string; href: string; content: string; rank: number }[]>`
    SELECT id, "sourceType", "sourceId", title, href, content,
           ts_rank(to_tsvector('english', title || ' ' || content), websearch_to_tsquery('english', ${q})) AS rank
    FROM "KnowledgeChunk"
    WHERE reviewed = true
      AND to_tsvector('english', title || ' ' || content) @@ websearch_to_tsquery('english', ${q})
    ORDER BY rank DESC
    LIMIT ${limit * 2}`;
  let results = rows;
  if (results.length === 0) {
    // Fall back to an OR query over significant words so short natural questions still retrieve.
    const words = q.toLowerCase().match(/[a-z]{4,}/g)?.slice(0, 8) ?? [];
    if (words.length) {
      const orQuery = words.join(" | ");
      results = await prisma.$queryRaw<typeof rows>`
        SELECT id, "sourceType", "sourceId", title, href, content,
               ts_rank(to_tsvector('english', title || ' ' || content), to_tsquery('english', ${orQuery})) AS rank
        FROM "KnowledgeChunk"
        WHERE reviewed = true AND to_tsvector('english', title || ' ' || content) @@ to_tsquery('english', ${orQuery})
        ORDER BY rank DESC LIMIT ${limit * 2}`;
    }
  }
  return results
    .filter((r) => !sourceTypes || sourceTypes.includes(r.sourceType))
    .slice(0, limit)
    .map((r) => ({ id: `${r.sourceType}:${r.sourceId}`, title: r.title, href: r.href, content: sanitizeRetrieved(r.content), sourceType: r.sourceType }));
}
