import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { AdminTitle, Table, td } from "../ui";

export const metadata = { title: "Admin · Audit log" };

export default async function AdminAudit({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePagePermission("audit.view");
  const { q } = await searchParams;
  const logs = await prisma.auditLog.findMany({ where: q ? { OR: [{ action: { contains: q } }, { targetType: { contains: q } }, { targetId: q }] } : {}, orderBy: { createdAt: "desc" }, take: 200, include: { actor: { select: { email: true } } } });
  return (
    <div>
      <AdminTitle eyebrow="Platform" title="Audit log" />
      <p className="mb-4 text-sm text-[var(--atmo-muted)]">Append-only. Records who did what to which record — never private content.</p>
      <form className="mb-4 max-w-sm"><input name="q" defaultValue={q} placeholder="Filter by action or target" className="field" aria-label="Filter" /></form>
      <Table head={["When", "Actor", "Action", "Target", "Details"]} empty={logs.length === 0}>{logs.map((l) => <tr key={l.id}><td className={td}>{l.createdAt.toLocaleString("en-IN")}</td><td className={td}>{l.actor?.email ?? "system"}</td><td className={`${td} font-mono text-xs`}>{l.action}</td><td className={td}>{l.targetType} <span className="text-xs text-[var(--atmo-muted)]">{l.targetId}</span></td><td className={`${td} font-mono text-xs`}>{JSON.stringify(l.meta)}</td></tr>)}</Table>
    </div>
  );
}
