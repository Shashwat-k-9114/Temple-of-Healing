"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireViewer, requirePermission, audit } from "@/lib/authz";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createPayment } from "@/lib/commerce/payments";

export async function enrollInCourse(courseId: string) {
  const viewer = await requireViewer();
  enforceRateLimit(`course:enroll:${viewer.id}`, 20, 60 * 60_000);
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course || course.status !== "PUBLISHED") throw new Error("Course not found.");
  if (course.pricePaise === 0) {
    await prisma.courseEnrollment.upsert({ where: { courseId_userId: { courseId, userId: viewer.id } }, create: { courseId, userId: viewer.id }, update: {} });
    revalidatePath(`/academy/${course.slug}`);
    redirect(`/academy/${course.slug}`);
  }
  const payment = await createPayment({
    userId: viewer.id,
    purpose: "COURSE",
    refId: course.id,
    listPricePaise: course.pricePaise,
    payeeExpertId: course.instructorId,
    commissionScope: course.instructorId ? "COURSE" : null,
    idempotencyKey: `course:${course.id}:${viewer.id}`,
  });
  if (payment.status === "PAID") redirect(`/academy/${course.slug}`);
  redirect(`/checkout/${payment.id}`);
}

const LessonDone = z.object({ lessonId: z.string(), answers: z.array(z.number().int()).max(30).optional() });

/** Marks a lesson complete (quizzes must reach 70%). Issues a certificate once every required lesson is done. */
export async function completeLesson(input: unknown) {
  const viewer = await requireViewer();
  const { lessonId, answers } = LessonDone.parse(input);
  const lesson = await prisma.lesson.findUnique({ where: { id: lessonId }, include: { module: { include: { course: true } } } });
  if (!lesson) throw new Error("Lesson not found.");
  const course = lesson.module.course;
  const enrollment = await prisma.courseEnrollment.findUnique({ where: { courseId_userId: { courseId: course.id, userId: viewer.id } } });
  if (!enrollment) throw new Error("Enrol to track progress.");
  let quizScore: number | null = null;
  if (lesson.kind === "quiz") {
    const qs = (lesson.quiz as { answer: number }[]) ?? [];
    if (!answers || answers.length !== qs.length) throw new Error("Answer every question.");
    const correct = qs.filter((q, i) => q.answer === answers[i]).length;
    quizScore = Math.round((correct / Math.max(1, qs.length)) * 100);
    if (quizScore < 70) return { passed: false, score: quizScore };
  }
  await prisma.lessonProgress.upsert({
    where: { enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId } },
    create: { enrollmentId: enrollment.id, lessonId, quizScore },
    update: { quizScore },
  });
  const [required, done] = await Promise.all([
    prisma.lesson.count({ where: { required: true, module: { courseId: course.id } } }),
    prisma.lessonProgress.count({ where: { enrollmentId: enrollment.id, lesson: { required: true } } }),
  ]);
  let certificate: string | null = enrollment.certificateSerial;
  if (done >= required && !enrollment.completedAt) {
    certificate = course.certificateEnabled ? `TOH-C-${new Date().getFullYear()}-${randomBytes(5).toString("hex").toUpperCase()}` : null;
    await prisma.courseEnrollment.update({ where: { id: enrollment.id }, data: { completedAt: new Date(), certificateSerial: certificate } });
  }
  revalidatePath(`/academy/${course.slug}`);
  return { passed: true, score: quizScore, completedCourse: done >= required, certificate };
}

export async function reviewCourseAsLearner(fd: FormData) {
  const viewer = await requireViewer();
  const courseId = z.string().parse(fd.get("courseId"));
  const rating = z.coerce.number().int().min(1).max(5).parse(fd.get("rating"));
  const body = z.string().trim().max(2000).optional().parse(fd.get("body") || undefined);
  const e = await prisma.courseEnrollment.findUnique({ where: { courseId_userId: { courseId, userId: viewer.id } }, include: { course: true } });
  if (!e?.completedAt) throw new Error("Complete the course to review it.");
  await prisma.courseEnrollment.update({ where: { id: e.id }, data: { rating, reviewBody: body } });
  revalidatePath(`/academy/${e.course.slug}`);
}

// ---------------- Course builder ----------------

async function editableCourse(courseId: string) {
  const viewer = await requireViewer();
  const course = await prisma.course.findUnique({ where: { id: courseId }, include: { instructor: true } });
  if (!course) throw new Error("Not found.");
  const own = course.instructor?.userId === viewer.id;
  if (!own && !viewer.permissions.has("courses.review")) throw new Error("Not found.");
  return { viewer, course };
}

const CourseSchema = z.object({
  title: z.string().trim().min(3).max(140),
  subtitle: z.string().trim().min(3).max(200),
  description: z.string().trim().min(20).max(6000),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  format: z.enum(["self_paced", "cohort", "live"]),
  priceRupees: z.coerce.number().min(0).max(200000),
});

export async function createCourse(fd: FormData) {
  const viewer = await requireViewer();
  const expert = await prisma.expertProfile.findUnique({ where: { userId: viewer.id } });
  if (expert?.status !== "VERIFIED") throw new Error("Only verified experts can create courses.");
  const data = CourseSchema.parse(Object.fromEntries(fd));
  const base = data.title.toLowerCase().replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 60);
  const slug = (await prisma.course.findUnique({ where: { slug: base } })) ? `${base}-${randomBytes(2).toString("hex")}` : base;
  const c = await prisma.course.create({ data: { slug, title: data.title, subtitle: data.subtitle, description: data.description, level: data.level, format: data.format, pricePaise: Math.round(data.priceRupees * 100), instructorId: expert.id, authorName: expert.displayName, status: "DRAFT" } });
  redirect(`/pro/courses/${c.id}`);
}

export async function updateCourse(courseId: string, fd: FormData) {
  await editableCourse(courseId);
  const data = CourseSchema.parse(Object.fromEntries(fd));
  await prisma.course.update({ where: { id: courseId }, data: { title: data.title, subtitle: data.subtitle, description: data.description, level: data.level, format: data.format, pricePaise: Math.round(data.priceRupees * 100) } });
  revalidatePath(`/pro/courses/${courseId}`);
}

export async function addModule(courseId: string, title: string) {
  await editableCourse(courseId);
  const t = z.string().trim().min(2).max(120).parse(title);
  const count = await prisma.courseModule.count({ where: { courseId } });
  await prisma.courseModule.create({ data: { courseId, order: count + 1, title: t } });
  revalidatePath(`/pro/courses/${courseId}`);
}

const LessonSchema = z.object({
  moduleId: z.string(),
  title: z.string().trim().min(2).max(140),
  kind: z.enum(["reading", "video", "audio", "practice", "quiz", "assignment"]),
  body: z.string().trim().max(30000).optional(),
  mediaUrl: z.string().trim().url().optional(),
  practiceSlug: z.string().trim().max(80).optional(),
  durationMin: z.coerce.number().int().min(1).max(240),
  quiz: z.string().optional(),
});

export async function addLesson(fd: FormData) {
  const data = LessonSchema.parse({
    moduleId: fd.get("moduleId"),
    title: fd.get("title"),
    kind: fd.get("kind"),
    body: fd.get("body") || undefined,
    mediaUrl: fd.get("mediaUrl") || undefined,
    practiceSlug: fd.get("practiceSlug") || undefined,
    durationMin: fd.get("durationMin") || 5,
    quiz: fd.get("quiz") || undefined,
  });
  const mod = await prisma.courseModule.findUniqueOrThrow({ where: { id: data.moduleId } });
  await editableCourse(mod.courseId);
  let quiz: { q: string; options: string[]; answer: number }[] | undefined;
  if (data.kind === "quiz") {
    // Format: one question per block — first line the question, following lines options, the correct one prefixed with "*".
    quiz = (data.quiz ?? "")
      .split(/\n\s*\n/)
      .map((block) => block.split("\n").map((l) => l.trim()).filter(Boolean))
      .filter((lines) => lines.length >= 3)
      .map(([q, ...opts]) => ({ q, options: opts.map((o) => o.replace(/^\*\s*/, "")), answer: Math.max(0, opts.findIndex((o) => o.startsWith("*"))) }));
    if (!quiz.length) throw new Error("Add at least one question with options, marking the correct one with *.");
  }
  const count = await prisma.lesson.count({ where: { moduleId: mod.id } });
  await prisma.lesson.create({ data: { moduleId: mod.id, order: count + 1, title: data.title, kind: data.kind, body: data.body, mediaUrl: data.mediaUrl, practiceSlug: data.practiceSlug, durationMin: data.durationMin, quiz } });
  revalidatePath(`/pro/courses/${mod.courseId}`);
}

export async function submitCourse(courseId: string) {
  const { viewer, course } = await editableCourse(courseId);
  const lessons = await prisma.lesson.count({ where: { module: { courseId } } });
  if (lessons === 0) throw new Error("Add at least one lesson first.");
  if (course.status !== "DRAFT") throw new Error("Already submitted.");
  await prisma.course.update({ where: { id: courseId }, data: { status: "IN_REVIEW" } });
  await audit(viewer.id, "course.submitted", "Course", courseId);
  revalidatePath(`/pro/courses/${courseId}`);
}

export async function decideCourse(fd: FormData) {
  const viewer = await requirePermission("courses.review");
  const id = z.string().parse(fd.get("id"));
  const decision = z.enum(["publish", "return", "archive"]).parse(fd.get("decision"));
  const status = decision === "publish" ? "PUBLISHED" : decision === "return" ? "DRAFT" : "ARCHIVED";
  const course = await prisma.course.update({ where: { id }, data: { status }, include: { instructor: true } });
  if (course.instructor) await prisma.notification.create({ data: { userId: course.instructor.userId, kind: "course", title: `Course “${course.title}”: ${decision === "publish" ? "published" : decision === "return" ? "returned for changes" : "archived"}`, href: `/pro/courses/${course.id}` } });
  await audit(viewer.id, `course.${decision}`, "Course", id);
  revalidatePath("/admin/academy");
  revalidatePath("/academy");
}
