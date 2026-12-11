import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { AdminTitle, Table, td } from "../ui";

export const metadata = { title: "Admin · Expert verification" };

export default async function AdminExperts({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePagePermission("experts.verify");
  const { status } = await searchParams;
  const filter = status ?? "queue";
  const experts = await prisma.expertProfile.findMany({
    where: filter === "queue" ? { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } : filter === "all" ? {} : { status: filter as never },
    orderBy: { updatedAt: "asc" },
    include: { _count: { select: { credentials: true } } },
  });
  return (
    <div>
      <AdminTitle eyebrow="People" title="Expert verification" />
      <div className="mb-5 flex flex-wrap gap-2">{["queue", "VERIFIED", "REJECTED", "SUSPENDED", "DRAFT", "all"].map((s) => <Link key={s} href={`/admin/experts?status=${s}`} className="chip !min-h-9 text-sm" aria-pressed={filter === s}>{s === "queue" ? "Awaiting review" : s.toLowerCase()}</Link>)}</div>
      <Table head={["Expert", "Category", "Status", "Credentials", "Waiting since"]} empty={experts.length === 0}>
        {experts.map((e) => (
          <tr key={e.id}>
            <td className={td}><Link href={`/admin/experts/${e.id}`} className="underline">{e.displayName}</Link><span className="block text-xs text-[var(--atmo-muted)]">{e.profession}{e.isDemo ? " · demo" : ""}</span></td>
            <td className={td}>{e.kind === "REGULATED_CLINICAL" ? "Regulated" : "Wellbeing"}</td>
            <td className={td}>{e.status.toLowerCase().replace("_", " ")}</td>
            <td className={td}>{e._count.credentials}</td>
            <td className={td}>{e.updatedAt.toLocaleDateString("en-IN")}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
