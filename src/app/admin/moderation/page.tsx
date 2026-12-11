import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { resolveReport, decideAppeal, reviewHeldPost } from "@/lib/actions/commons";
import { Notice } from "@/components/ui/kit";
import { AdminTitle } from "../ui";
import { ActionForm } from "../actions-ui";

export const metadata = { title: "Admin · Moderation" };

export default async function AdminModeration() {
  const viewer = await requirePagePermission("moderation.act");
  const [held, reports, appeals] = await Promise.all([
    prisma.post.findMany({ where: { status: "PENDING_REVIEW" }, orderBy: { createdAt: "asc" }, include: { author: { select: { name: true } } } }),
    prisma.report.findMany({ where: { status: "OPEN" }, orderBy: { createdAt: "asc" } }),
    viewer.permissions.has("moderation.appeals") ? prisma.report.findMany({ where: { status: "APPEALED" }, orderBy: { createdAt: "asc" } }) : Promise.resolve([]),
  ]);
  const postIds = reports.filter((r) => r.targetType === "post").map((r) => r.targetId);
  const posts = new Map((await prisma.post.findMany({ where: { id: { in: postIds } }, select: { id: true, body: true } })).map((p) => [p.id, p.body]));
  return (
    <div className="space-y-12">
      <AdminTitle eyebrow="Community" title="Moderation & appeals" />
      <p className="max-w-3xl text-sm text-[var(--atmo-muted)]">Moderators see public content and reports only — never journals, Guide conversations or consultation messages.</p>
      <section>
        <h2 className="t-heading">Held by automatic screening ({held.length})</h2>
        <ul className="mt-4 space-y-3">
          {held.map((p) => (
            <li key={p.id} className="surface p-4 text-sm">
              <p className="text-xs text-[var(--atmo-muted)]">{p.author.name ?? "Member"} · {p.createdAt.toLocaleString("en-IN")} · flags: {p.moderationNote}</p>
              {p.moderationNote?.includes("possible_crisis") && <div className="my-2"><Notice tone="danger">This post may indicate someone at risk. Do not publish. Consider reaching out to the member with support resources via the support process.</Notice></div>}
              <p className="mt-2 whitespace-pre-line">{p.body}</p>
              <ActionForm action={reviewHeldPost} className="mt-3 flex gap-2" success="Done."><input type="hidden" name="id" value={p.id} /><button name="decision" value="approve" className="btn btn-outline btn-sm">Approve</button><button name="decision" value="remove" className="btn btn-danger btn-sm">Remove</button></ActionForm>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="t-heading">Open reports ({reports.length})</h2>
        <ul className="mt-4 space-y-3">
          {reports.map((r) => (
            <li key={r.id} className="surface p-4 text-sm">
              <p><strong>{r.reason.replace("_", " ")}</strong> · {r.targetType} <span className="text-[var(--atmo-muted)]">{r.targetId}</span> · {r.createdAt.toLocaleString("en-IN")}</p>
              {r.details && <p className="mt-1">“{r.details}”</p>}
              {posts.get(r.targetId) && <p className="mt-2 rounded-md border hairline p-2 whitespace-pre-line">{posts.get(r.targetId)}</p>}
              {r.targetType === "post" && <Link href={`/commons/post/${r.targetId}`} className="mt-1 inline-block underline">Open post</Link>}
              {r.targetType === "expert" && <Link href={`/admin/experts/${r.targetId}`} className="mt-1 inline-block underline">Open expert</Link>}
              <ActionForm action={resolveReport} className="mt-3 flex flex-wrap items-end gap-2" success="Resolved.">
                <input type="hidden" name="id" value={r.id} />
                <input name="resolution" placeholder="Resolution note" className="field !min-h-9 max-w-xs text-sm" aria-label="Resolution note" />
                <button name="action" value="hide" className="btn btn-outline btn-sm">Hide</button>
                <button name="action" value="remove" className="btn btn-danger btn-sm">Remove</button>
                {r.targetType === "expert" && <button name="action" value="suspend_expert" className="btn btn-danger btn-sm">Suspend expert</button>}
                <button name="action" value="dismiss" className="btn btn-quiet btn-sm">Dismiss</button>
              </ActionForm>
            </li>
          ))}
        </ul>
      </section>
      {viewer.permissions.has("moderation.appeals") && (
        <section>
          <h2 className="t-heading">Appeals ({appeals.length})</h2>
          <ul className="mt-4 space-y-3">{appeals.map((a) => (<li key={a.id} className="surface p-4 text-sm"><p>{a.targetType} {a.targetId} · original: {a.resolution}</p><p className="mt-1">Appeal: “{a.appealText}”</p><ActionForm action={decideAppeal} className="mt-3 flex gap-2" success="Decided."><input type="hidden" name="id" value={a.id} /><button name="decision" value="uphold" className="btn btn-outline btn-sm">Uphold appeal (restore)</button><button name="decision" value="deny" className="btn btn-quiet btn-sm">Deny</button></ActionForm></li>))}</ul>
        </section>
      )}
    </div>
  );
}
