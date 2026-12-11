import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatINR } from "@/lib/commerce/money";
import { hasEntitlement } from "@/lib/commerce/entitlements";
import { requireExpert } from "../lib";

export const metadata = { title: "Courses" };

export default async function ProCourses() {
  const { viewer, expert } = await requireExpert();
  const [courses, allowed] = await Promise.all([
    prisma.course.findMany({ where: { instructorId: expert.id }, include: { _count: { select: { enrollments: true } } }, orderBy: { createdAt: "desc" } }),
    hasEntitlement(viewer.id, "pro_courses"),
  ]);
  const canCreate = expert.status === "VERIFIED" && (allowed || expert.isDemo);
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="t-eyebrow">Courses</p><h1 className="t-title mt-2">Your courses</h1></div>
        {canCreate ? <Link href="/pro/courses/new" className="btn btn-primary">New course</Link> : <Link href="/pro/plan" className="btn btn-outline">Course publishing is in Professional</Link>}
      </div>
      <ul className="mt-8 divide-y hairline border-y hairline">
        {courses.map((c) => (<li key={c.id}><Link href={`/pro/courses/${c.id}`} className="flex justify-between gap-3 py-4"><span><span className="block font-display text-lg">{c.title}</span><span className="text-sm text-[var(--atmo-muted)]">{formatINR(c.pricePaise, { free: "Free" })} · {c._count.enrollments} enrolled</span></span><span className="badge self-center capitalize">{c.status.toLowerCase().replace("_", " ")}</span></Link></li>))}
        {courses.length === 0 && <li className="py-6 text-sm text-[var(--atmo-muted)]">No courses yet.</li>}
      </ul>
    </div>
  );
}
