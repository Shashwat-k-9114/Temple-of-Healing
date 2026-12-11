import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { TYPE_LABEL } from "@/lib/content/studios";
import { AdminTitle, Table, td } from "../ui";

export const metadata = { title: "Admin · Studios" };

export default async function AdminContent({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const viewer = await requirePagePermission("content.review");
  const { status } = await searchParams;
  const s = status ?? "IN_REVIEW";
  const items = await prisma.contentItem.findMany({ where: s === "all" ? {} : { status: s as never }, orderBy: { updatedAt: "desc" }, include: { author: { select: { name: true } }, expert: { select: { displayName: true } } } });
  return (
    <div>
      <AdminTitle eyebrow="Editorial" title="Temple Studios">{viewer.permissions.has("content.edit") && <Link href="/admin/content/new" className="btn btn-primary btn-sm">New editorial piece</Link>}</AdminTitle>
      <div className="mb-5 flex flex-wrap gap-2">{["IN_REVIEW", "SCHEDULED", "PUBLISHED", "CHANGES_REQUESTED", "DRAFT", "ARCHIVED", "all"].map((x) => <Link key={x} href={`/admin/content?status=${x}`} className="chip !min-h-9 text-sm" aria-pressed={s === x}>{x.toLowerCase().replace("_", " ")}</Link>)}</div>
      <Table head={["Title", "Format", "Author", "Status", "Flags", "Updated"]} empty={items.length === 0}>
        {items.map((i) => (
          <tr key={i.id}>
            <td className={td}><Link href={`/admin/content/${i.id}`} className="underline">{i.title}</Link></td>
            <td className={td}>{TYPE_LABEL[i.type]}</td>
            <td className={td}>{i.expert?.displayName ?? i.author.name}</td>
            <td className={td}>{i.status.toLowerCase().replace("_", " ")}</td>
            <td className={td}>{i.reviewNotes?.startsWith("Automatic screening") ? <span className="text-[var(--danger)]">screening flags</span> : "—"}</td>
            <td className={td}>{i.updatedAt.toLocaleDateString("en-IN")}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
