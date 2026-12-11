import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { formatINR } from "@/lib/commerce/money";
import { enrollInCourse } from "@/lib/actions/academy";
import { Container, Notice } from "@/components/ui/kit";
import { IconCheck } from "@/components/ui/icons";
import { CourseReview } from "./course-review";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = await prisma.course.findUnique({ where: { slug: (await params).slug } });
  return c ? { title: c.title, description: c.subtitle } : {};
}

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const viewer = await getViewer();
  const course = await prisma.course.findUnique({
    where: { slug },
    include: { instructor: true, modules: { orderBy: { order: "asc" }, include: { lessons: { orderBy: { order: "asc" } } } }, enrollments: { where: { rating: { not: null } }, select: { rating: true, reviewBody: true } } },
  });
  const canPreview = viewer && course && (course.instructor?.userId === viewer.id || viewer.permissions.has("courses.review"));
  if (!course || (course.status !== "PUBLISHED" && !canPreview)) notFound();
  const enrollment = viewer ? await prisma.courseEnrollment.findUnique({ where: { courseId_userId: { courseId: course.id, userId: viewer.id } }, include: { progress: true } }) : null;
  const done = new Set(enrollment?.progress.map((p) => p.lessonId) ?? []);
  const lessons = course.modules.flatMap((m) => m.lessons);
  const next = lessons.find((l) => !done.has(l.id)) ?? lessons[0];
  const enroll = enrollInCourse.bind(null, course.id);
  const avg = course.enrollments.length ? course.enrollments.reduce((a, e) => a + (e.rating ?? 0), 0) / course.enrollments.length : null;

  return (
    <Container className="grid gap-12 pb-24 pt-10 md:pt-16 lg:grid-cols-[1.2fr_0.8fr]">
      <div>
        <Link href="/academy" className="t-eyebrow hover:underline">Temple Academy</Link>
        <h1 className="t-display mt-3">{course.title}</h1>
        <p className="t-lede mt-4">{course.subtitle}</p>
        <p className="mt-4 text-sm text-[var(--atmo-muted)]">
          {course.instructor ? <>by <Link href={`/experts/${course.instructor.slug}`} className="underline">{course.instructor.displayName}</Link></> : `by ${course.authorName}`} · {course.level} · {lessons.length} lessons · {lessons.reduce((a, l) => a + l.durationMin, 0)} min
          {avg ? ` · ★ ${avg.toFixed(1)} (${course.enrollments.length})` : ""}
        </p>
        {course.status !== "PUBLISHED" && <div className="mt-6"><Notice tone="caution" title="Preview">Status: {course.status.toLowerCase().replace("_", " ")}.</Notice></div>}
        <div className="prose-temple mt-8 whitespace-pre-line">{course.description}</div>
        <section className="mt-12">
          <h2 className="t-heading">Curriculum</h2>
          <ol className="mt-4 space-y-6">
            {course.modules.map((m) => (
              <li key={m.id}>
                <p className="label">Module {m.order} · {m.title}</p>
                <ol className="divide-y hairline border-y hairline">
                  {m.lessons.map((l) => (
                    <li key={l.id}>
                      {enrollment ? (
                        <Link href={`/academy/${course.slug}/learn/${l.id}`} className="flex items-center justify-between gap-3 py-3 hover:underline">
                          <span className="flex items-center gap-3">{done.has(l.id) ? <IconCheck size={16} className="text-[var(--forest)]" /> : <span className="h-4 w-4 rounded-full border hairline" />}{l.title}</span>
                          <span className="text-xs text-[var(--atmo-muted)]">{l.kind} · {l.durationMin} min</span>
                        </Link>
                      ) : (
                        <div className="flex items-center justify-between gap-3 py-3"><span>{l.title}</span><span className="text-xs text-[var(--atmo-muted)]">{l.kind} · {l.durationMin} min</span></div>
                      )}
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ol>
        </section>
      </div>
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="surface p-6">
          <p className="font-display text-3xl">{formatINR(course.pricePaise, { free: "Free" })}</p>
          {!viewer ? (
            <Link href={`/sign-in?callbackUrl=/academy/${course.slug}`} className="btn btn-primary mt-5 w-full">Sign in to enrol</Link>
          ) : enrollment ? (
            <>
              <p className="mt-3 text-sm">{done.size} of {lessons.length} lessons complete</p>
              <div className="mt-2 h-1.5 rounded-full bg-[var(--line-strong)]"><div className="h-full rounded-full bg-[var(--forest)]" style={{ width: `${(done.size / Math.max(1, lessons.length)) * 100}%` }} /></div>
              {enrollment.completedAt ? (
                enrollment.certificateSerial && <Link href={`/academy/certificate/${enrollment.certificateSerial}`} className="btn btn-primary mt-5 w-full">View certificate</Link>
              ) : (
                next && <Link href={`/academy/${course.slug}/learn/${next.id}`} className="btn btn-primary mt-5 w-full">{done.size ? "Continue" : "Start"}</Link>
              )}
            </>
          ) : (
            <form action={enroll}><button type="submit" className="btn btn-primary mt-5 w-full">{course.pricePaise ? "Enrol" : "Enrol for free"}</button></form>
          )}
          {course.certificateEnabled && <p className="mt-4 text-xs text-[var(--atmo-muted)]">Includes a certificate of completion. It confirms you completed this course; it is not an accredited, professional or medical qualification.</p>}
        </div>
        {enrollment?.completedAt && !enrollment.rating && <div className="mt-6"><CourseReview courseId={course.id} /></div>}
      </aside>
    </Container>
  );
}
