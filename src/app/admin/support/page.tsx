import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { updateTicket } from "@/lib/actions/admin-ops";
import { AdminTitle } from "../ui";
import { ActionForm } from "../actions-ui";

export const metadata = { title: "Admin · Support" };

export default async function AdminSupport({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  await requirePagePermission("support.tickets");
  const { all } = await searchParams;
  const tickets = await prisma.supportTicket.findMany({ where: all ? {} : { status: { in: ["OPEN", "PENDING"] } }, orderBy: { createdAt: "asc" } });
  return (
    <div>
      <AdminTitle eyebrow="People" title="Support tickets"><a href={all ? "/admin/support" : "/admin/support?all=1"} className="btn btn-outline btn-sm">{all ? "Open only" : "Show all"}</a></AdminTitle>
      <ul className="space-y-4">
        {tickets.map((t) => (
          <li key={t.id} className="surface p-5 text-sm">
            <p className="font-medium">{t.subject} <span className="badge ml-2">{t.category}</span> <span className="badge">{t.status.toLowerCase()}</span></p>
            <p className="text-xs text-[var(--atmo-muted)]">{t.email} · {t.createdAt.toLocaleString("en-IN")}</p>
            <p className="mt-2 whitespace-pre-line">{t.body}</p>
            {t.category === "safety" && <p className="mt-2 text-[var(--danger)]">Safety ticket — escalate to the moderation lead today.</p>}
            <ActionForm action={updateTicket} className="mt-3 grid gap-2" success="Updated."><input type="hidden" name="id" value={t.id} /><textarea name="resolution" defaultValue={t.resolution ?? ""} placeholder="Resolution / reply summary" className="field !min-h-16" aria-label="Resolution" /><div className="flex gap-2">{(["PENDING", "RESOLVED", "CLOSED"] as const).map((s) => <button key={s} name="status" value={s} className="btn btn-outline btn-sm">{s.toLowerCase()}</button>)}</div></ActionForm>
          </li>
        ))}
        {tickets.length === 0 && <li className="text-sm text-[var(--atmo-muted)]">No open tickets.</li>}
      </ul>
    </div>
  );
}
