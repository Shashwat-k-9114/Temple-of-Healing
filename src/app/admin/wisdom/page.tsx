import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { CATEGORY_LABELS } from "@content/schema/technique";
import { categoryToSlug } from "@/lib/content/techniques";
import { PublishToggleButton } from "@/components/publish-toggle-button";
import { EvidenceBadge } from "@/components/ui/kit";
import { AdminTitle, Table, td } from "../ui";

export const metadata = { title: "Admin · Wisdom & evidence" };

export default async function AdminWisdom({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  await requirePagePermission("evidence.review");
  const { level } = await searchParams;
  const [techniques, importCount, counts] = await Promise.all([
    prisma.technique.findMany({ where: level ? { evidenceLevel: level as never } : {}, orderBy: { sourceSequence: "asc" }, include: { _count: { select: { references: true } } } }),
    prisma.contentImport.count(),
    prisma.technique.groupBy({ by: ["category"], _count: true }),
  ]);
  return (
    <div>
      <AdminTitle eyebrow="Editorial" title="Wisdom & evidence"><Link href="/admin/import" className="btn btn-outline btn-sm">Import status ({importCount} run{importCount === 1 ? "" : "s"})</Link></AdminTitle>
      <p className="mb-4 text-sm text-[var(--atmo-muted)]">{counts.map((c) => `${CATEGORY_LABELS[categoryToSlug(c.category)]}: ${c._count}`).join(" · ")} · total {counts.reduce((a, c) => a + c._count, 0)}</p>
      <div className="mb-5 flex flex-wrap gap-2">{["", "ESTABLISHED", "EMERGING", "INCONCLUSIVE", "TRADITIONAL", "UNSUPPORTED"].map((l) => <Link key={l} href={l ? `/admin/wisdom?level=${l}` : "/admin/wisdom"} className="chip !min-h-9 text-sm" aria-pressed={(level ?? "") === l}>{l ? l.toLowerCase() : "all"}</Link>)}</div>
      <Table head={["#", "Technique", "Evidence", "References", "Last reviewed", "Published"]}>
        {techniques.map((t) => (
          <tr key={t.id}>
            <td className={td}>{t.sourceSequence}</td>
            <td className={td}><Link href={`/admin/wisdom/${t.id}`} className="underline">{t.name}</Link></td>
            <td className={td}><EvidenceBadge level={t.evidenceLevel} supervision={t.supervisionRequired} /></td>
            <td className={td}>{t._count.references}</td>
            <td className={td}>{t.lastReviewedAt?.toLocaleDateString("en-IN") ?? "—"}</td>
            <td className={td}><PublishToggleButton techniqueId={t.id} publishState={t.publishState} /></td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
