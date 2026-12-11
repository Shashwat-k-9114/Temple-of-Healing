import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { rolePermissions } from "@/lib/authz";
import { requirePagePermission } from "@/lib/authz-page";
import { setStaffRole } from "@/lib/actions/admin-ops";
import type { StaffRole } from "@prisma/client";
import { AdminTitle } from "../../ui";
import { ActionForm } from "../../actions-ui";

export const metadata = { title: "Admin · User" };
const ROLES: StaffRole[] = ["EDITOR", "MODERATOR", "VERIFIER", "FINANCE", "SUPPORT", "AI_ADMIN", "EVENTS"];

export default async function AdminUser({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requirePagePermission("users.view");
  const { id } = await params;
  const u = await prisma.user.findUnique({ where: { id }, include: { staffRoles: true, expertProfile: true, subscriptions: { include: { plan: true } }, _count: { select: { clientBookings: true, posts: true, reportsFiled: true } } } });
  if (!u) notFound();
  const has = new Set(u.staffRoles.map((r) => r.role));
  return (
    <div className="max-w-3xl">
      <AdminTitle eyebrow="Users" title={u.name ?? u.email ?? "User"} />
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <div><dt className="label">Email</dt><dd>{u.email}</dd></div>
        <div><dt className="label">Joined</dt><dd>{u.createdAt.toLocaleString("en-IN")}</dd></div>
        <div><dt className="label">Activity</dt><dd>{u._count.clientBookings} bookings · {u._count.posts} posts · {u._count.reportsFiled} reports filed</dd></div>
        <div><dt className="label">Expert profile</dt><dd>{u.expertProfile ? <Link href={`/admin/experts/${u.expertProfile.id}`} className="underline">{u.expertProfile.status.toLowerCase()}</Link> : "—"}</dd></div>
        {viewer.permissions.has("finance.view") && <div className="sm:col-span-2"><dt className="label">Subscriptions</dt><dd>{u.subscriptions.map((s) => `${s.plan.name} (${s.status.toLowerCase()})`).join(", ") || "—"}</dd></div>}
      </dl>
      <section className="mt-10">
        <h2 className="t-heading">Staff roles</h2>
        <p className="mt-1 text-sm text-[var(--atmo-muted)]">{u.role === "ADMIN" ? "Super administrator (granted out-of-band via scripts/promote-admin.ts)." : "Grant only what the job needs."}</p>
        <ul className="mt-4 divide-y hairline border-y hairline">
          {ROLES.map((r) => (
            <li key={r} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div><p className="font-medium">{r.replace("_", " ").toLowerCase()}</p><p className="text-xs text-[var(--atmo-muted)]">{rolePermissions(r).filter((p) => p !== "admin.access").join(", ")}</p></div>
              {viewer.permissions.has("users.manage_roles") && u.id !== viewer.id ? (
                <ActionForm action={setStaffRole} success={has.has(r) ? "Revoked." : "Granted."}>
                  <input type="hidden" name="userId" value={u.id} /><input type="hidden" name="role" value={r} /><input type="hidden" name="grant" value={has.has(r) ? "false" : "true"} />
                  <button type="submit" className={`btn btn-sm ${has.has(r) ? "btn-danger" : "btn-outline"}`}>{has.has(r) ? "Revoke" : "Grant"}</button>
                </ActionForm>
              ) : (<span className="badge">{has.has(r) ? "held" : "—"}</span>)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
