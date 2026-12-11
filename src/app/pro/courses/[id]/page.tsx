import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { updateCourse } from "@/lib/actions/academy";
import { requireExpert } from "../../lib";
import { CourseFields } from "../course-fields";
import { ModuleAdder, LessonAdder, SubmitCourse } from "./builder";

export const metadata = { title: "Course builder" };

export default async function CourseBuilder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { expert } = await requireExpert();
  const c = await prisma.course.findUnique({ where: { id }, include: { modules: { orderBy: { order: "asc" }, include: { lessons: { orderBy: { order: "asc" } } } }, enrollments: { include: { _count: { select: { progress: true } } } } } });
  if (!c || c.instructorId !== expert.id) notFound();
  const lessonCount = c.modules.reduce((a, m) => a + m.lessons.length, 0);
  const update = updateCourse.bind(null, c.id);
  return (
    <div className="space-y-12">
      <div>
        <Link href="/pro/courses" className="t-eyebrow hover:underline">Courses</Link>
        <h1 className="t-title mt-2">{c.title}</h1>
        <p className="mt-2 text-sm">Status: <span className="capitalize">{c.status.toLowerCase().replace("_", " ")}</span> · <Link href={`/academy/${c.slug}`} className="underline">Preview</Link> · {c.enrollments.length} enrolled · {c.enrollments.filter((e) => e.completedAt).length} completed</p>
        {c.status === "DRAFT" && <div className="mt-4"><SubmitCourse courseId={c.id} /></div>}
      </div>
      <section>
        <h2 className="t-heading">Curriculum</h2>
        <ol className="mt-4 space-y-6">
          {c.modules.map((m) => (
            <li key={m.id} className="surface p-5">
              <p className="font-display text-xl">Module {m.order}: {m.title}</p>
              <ol className="mt-3 space-y-1 text-sm">{m.lessons.map((l) => <li key={l.id}>{l.order}. {l.title} <span className="text-[var(--atmo-muted)]">· {l.kind} · {l.durationMin} min</span></li>)}</ol>
              <details className="mt-4"><summary className="cursor-pointer text-sm underline">Add a lesson</summary><div className="mt-4"><LessonAdder moduleId={m.id} /></div></details>
            </li>
          ))}
        </ol>
        <div className="mt-6"><ModuleAdder courseId={c.id} /></div>
        <p className="mt-3 text-sm text-[var(--atmo-muted)]">{lessonCount} lessons in total.</p>
      </section>
      <section>
        <h2 className="t-heading">Details & pricing</h2>
        <form action={update} className="mt-5 max-w-2xl space-y-5"><CourseFields c={c} /><button type="submit" className="btn btn-outline">Save details</button></form>
      </section>
      {c.enrollments.length > 0 && (
        <section>
          <h2 className="t-heading">Student progress</h2>
          <p className="mt-2 text-sm text-[var(--atmo-muted)]">Aggregate progress only.</p>
          <ul className="mt-3 text-sm">{c.enrollments.map((e, i) => <li key={e.id}>Learner {i + 1}: {e._count.progress} / {lessonCount} lessons{e.completedAt ? " · completed" : ""}</li>)}</ul>
        </section>
      )}
    </div>
  );
}
