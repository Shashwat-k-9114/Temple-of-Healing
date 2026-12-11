import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { togglePracticePublished, updatePractice } from "@/lib/actions/admin-ops";
import { AdminTitle } from "../ui";
import { ActionForm, ActionButton } from "../actions-ui";

export const metadata = { title: "Admin · Sanctuary" };

export default async function AdminSanctuary() {
  await requirePagePermission("practices.edit");
  const practices = await prisma.practice.findMany({ orderBy: [{ roomId: "asc" }, { order: "asc" }], include: { room: true, _count: { select: { sessions: true } } } });
  const ratings = await prisma.practiceSession.groupBy({ by: ["practiceId"], where: { helpfulness: { not: null } }, _avg: { helpfulness: true }, _count: true });
  const byId = new Map(ratings.map((r) => [r.practiceId, r]));
  return (
    <div>
      <AdminTitle eyebrow="Editorial" title="Sanctuary practices" />
      <ul className="space-y-4">
        {practices.map((p) => (
          <li key={p.id} className="surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-display text-xl">{p.title} <span className="text-sm text-[var(--atmo-muted)]">· {p.room?.name} · {p.kind.toLowerCase()} · {Math.round(p.durationSec / 60)} min · {p._count.sessions} sessions{byId.get(p.id) ? ` · helpfulness ${byId.get(p.id)!._avg.helpfulness?.toFixed(1)} (${byId.get(p.id)!._count})` : ""}</span></p>
              <ActionButton action={togglePracticePublished.bind(null, p.id)} label={p.published ? "Unpublish" : "Publish"} />
            </div>
            <details className="mt-3"><summary className="cursor-pointer text-sm underline">Edit</summary>
              <ActionForm action={updatePractice} className="mt-4 grid gap-3">
                <input type="hidden" name="id" value={p.id} />
                <input name="title" defaultValue={p.title} className="field" aria-label="Title" />
                <textarea name="summary" defaultValue={p.summary} className="field !min-h-16" aria-label="Summary" />
                <textarea name="safetyNote" defaultValue={p.safetyNote} className="field !min-h-16" aria-label="Safety note" />
                <input name="authorName" defaultValue={p.authorName} className="field" aria-label="Author" />
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="premium" defaultChecked={p.premium} /> Temple Plus</label>
                <button type="submit" className="btn btn-primary btn-sm w-fit">Save</button>
              </ActionForm>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
