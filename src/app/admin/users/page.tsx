import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { AdminTitle, Table, td } from "../ui";

export const metadata = { title: "Admin · Users" };

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePagePermission("users.view");
  const { q } = await searchParams;
  const users = await prisma.user.findMany({
    where: q ? { OR: [{ email: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }] } : {},
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { staffRoles: true, expertProfile: { select: { status: true } } },
  });
  return (
    <div>
      <AdminTitle eyebrow="People" title="Users & roles" />
      <p className="mb-6 max-w-3xl text-sm text-[var(--atmo-muted)]">Account information only. No role in this system can open a member&apos;s journal, check-ins, Guide conversations or consultation notes.</p>
      <form className="mb-4 max-w-md"><label htmlFor="uq" className="sr-only">Search users</label><input id="uq" name="q" defaultValue={q} placeholder="Search by name or email" className="field" /></form>
      <Table head={["User", "Joined", "Roles", "Expert"]} empty={users.length === 0}>
        {users.map((u) => (
          <tr key={u.id}>
            <td className={td}><Link href={`/admin/users/${u.id}`} className="underline">{u.name ?? "—"}</Link><span className="block text-xs text-[var(--atmo-muted)]">{u.email}{u.isDemoUser ? " · demo" : ""}{u.deletedAt ? " · deleted" : ""}</span></td>
            <td className={td}>{u.createdAt.toLocaleDateString("en-IN")}</td>
            <td className={td}>{[u.role === "ADMIN" ? "SUPER ADMIN" : null, ...u.staffRoles.map((r) => r.role)].filter(Boolean).join(", ") || "—"}</td>
            <td className={td}>{u.expertProfile?.status.toLowerCase() ?? "—"}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
