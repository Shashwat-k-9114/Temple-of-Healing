import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { decideCourse } from "@/lib/actions/academy";
import { formatINR } from "@/lib/commerce/money";
import { AdminTitle, Table, td } from "../ui";
import { ActionForm } from "../actions-ui";

export const metadata = { title: "Admin · Academy" };

export default async function AdminAcademy() {
  await requirePagePermission("courses.review");
  const courses = await prisma.course.findMany({ orderBy: { updatedAt: "desc" }, include: { instructor: { select: { displayName: true } }, _count: { select: { enrollments: true } }, modules: { include: { _count: { select: { lessons: true } } } } } });
  return (
    <div>
      <AdminTitle eyebrow="Programmes" title="Academy" />
      <Table head={["Course", "Instructor", "Price", "Lessons", "Enrolled", "Status", "Decision"]}>
        {courses.map((c) => (
          <tr key={c.id}>
            <td className={td}><Link href={`/academy/${c.slug}`} className="underline">{c.title}</Link></td>
            <td className={td}>{c.instructor?.displayName ?? c.authorName}</td>
            <td className={td}>{formatINR(c.pricePaise, { free: "Free" })}</td>
            <td className={td}>{c.modules.reduce((a, m) => a + m._count.lessons, 0)}</td>
            <td className={td}>{c._count.enrollments}</td>
            <td className={td}>{c.status.toLowerCase().replace("_", " ")}</td>
            <td className={td}>
              <ActionForm action={decideCourse} className="flex flex-wrap gap-1" success="Done."><input type="hidden" name="id" value={c.id} />{c.status !== "PUBLISHED" && <button name="decision" value="publish" className="btn btn-outline btn-sm">Publish</button>}{c.status === "IN_REVIEW" && <button name="decision" value="return" className="btn btn-quiet btn-sm">Return</button>}{c.status !== "ARCHIVED" && <button name="decision" value="archive" className="btn btn-quiet btn-sm">Archive</button>}</ActionForm>
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
