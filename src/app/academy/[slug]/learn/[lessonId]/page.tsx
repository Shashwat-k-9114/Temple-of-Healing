import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { renderMarkdown } from "@/lib/markdown";
import { Container } from "@/components/ui/kit";
import { LessonComplete } from "./lesson-complete";

export const metadata: Metadata = { title: "Lesson" };

export default async function LessonPage({ params }: { params: Promise<{ slug: string; lessonId: string }> }) {
  const { slug, lessonId } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect(`/sign-in?callbackUrl=/academy/${slug}`);
  const lesson = await prisma.lesson.findUnique({ where: { id: lessonId }, include: { module: { include: { course: { include: { modules: { orderBy: { order: "asc" }, include: { lessons: { orderBy: { order: "asc" }, select: { id: true } } } } } } } } } });
  if (!lesson || lesson.module.course.slug !== slug) notFound();
  const course = lesson.module.course;
  const enrollment = await prisma.courseEnrollment.findUnique({ where: { courseId_userId: { courseId: course.id, userId: viewer.id } }, include: { progress: { where: { lessonId } } } });
  if (!enrollment) redirect(`/academy/${slug}`);
  const order = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
  const idx = order.indexOf(lesson.id);
  const nextId = order[idx + 1];
  const practice = lesson.practiceSlug ? await prisma.practice.findUnique({ where: { slug: lesson.practiceSlug } }) : null;
  const quiz = (lesson.quiz as { q: string; options: string[] }[] | null)?.map((q) => ({ q: q.q, options: q.options })) ?? null;

  return (
    <Container width="text" className="pb-24 pt-10 md:pt-16">
      <Link href={`/academy/${slug}`} className="t-eyebrow hover:underline">{course.title} · lesson {idx + 1} of {order.length}</Link>
      <h1 className="t-title mt-3">{lesson.title}</h1>
      <p className="mt-2 text-sm text-[var(--atmo-muted)]">{lesson.kind} · {lesson.durationMin} min</p>
      {lesson.body && <div className="prose-temple mt-8" dangerouslySetInnerHTML={{ __html: renderMarkdown(lesson.body) }} />}
      {lesson.mediaUrl && (lesson.kind === "audio" ? <audio controls src={lesson.mediaUrl} className="mt-8 w-full" /> : <p className="mt-8"><a href={lesson.mediaUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline">Open the lesson video</a></p>)}
      {practice && (
        <Link href={`/practice/${practice.slug}`} className="surface mt-8 flex items-center justify-between gap-4 p-5 hover:border-[var(--atmo-accent)]">
          <span><span className="block text-xs uppercase tracking-[0.14em] text-[var(--atmo-muted)]">Practice · {Math.round(practice.durationSec / 60)} min</span><span className="mt-1 block font-display text-xl">{practice.title}</span></span>
          <span className="btn btn-primary btn-sm">Begin</span>
        </Link>
      )}
      <div className="mt-12 border-t hairline pt-8">
        <LessonComplete lessonId={lesson.id} done={enrollment.progress.length > 0} quiz={quiz} nextHref={nextId ? `/academy/${slug}/learn/${nextId}` : `/academy/${slug}`} />
      </div>
    </Container>
  );
}
