import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { isEnabled } from "@/lib/platform/flags";
import { formatINR } from "@/lib/commerce/money";
import { Container, EmptyState, PageHeader } from "@/components/ui/kit";
import { Stepwell } from "@/components/art/motifs";

export const metadata: Metadata = { title: "Temple Academy", description: "Courses from Temple of Healing and verified experts." };
export const dynamic = "force-dynamic";

export default async function AcademyPage() {
  const demoOn = await isEnabled("demo_content");
  const courses = await prisma.course.findMany({
    where: { status: "PUBLISHED", ...(demoOn ? {} : { OR: [{ instructorId: null }, { instructor: { isDemo: false } }] }) },
    include: { instructor: { select: { displayName: true, isDemo: true } }, modules: { include: { _count: { select: { lessons: true } } } }, _count: { select: { enrollments: true } } },
    orderBy: { createdAt: "asc" },
  });
  return (
    <Container className="pb-24 pt-10 md:pt-16">
      <PageHeader eyebrow="Temple Academy" title="Learn at the pace of breath." lede="Self-paced courses, live classes and cohorts. Certificates confirm completion of a course — they are not professional or medical qualifications.">
        <Link href="/academy/my" className="btn btn-outline btn-sm">My learning</Link>
      </PageHeader>
      {courses.length === 0 ? (
        <div className="mt-12"><EmptyState title="Courses are being prepared." /></div>
      ) : (
        <ul className="mt-12 grid gap-6 md:grid-cols-2">
          {courses.map((c) => {
            const lessons = c.modules.reduce((a, m) => a + m._count.lessons, 0);
            return (
              <li key={c.id}>
                <Link href={`/academy/${c.slug}`} className="surface group grid h-full grid-cols-[6rem_1fr] gap-5 p-6 hover:border-[var(--atmo-accent)]">
                  <Stepwell className="w-full text-[var(--atmo-accent)]" tiers={5} />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--atmo-muted)]">{c.level} · {c.format.replace("_", "-")} · {lessons} lessons</p>
                    <h2 className="mt-1 font-display text-2xl leading-tight group-hover:underline group-hover:decoration-[var(--brass)] group-hover:underline-offset-4">{c.title}</h2>
                    <p className="mt-1 text-[0.95rem] text-[var(--atmo-muted)]">{c.subtitle}</p>
                    <p className="mt-3 text-sm">{c.instructor ? c.instructor.displayName : c.authorName.replace(/\s*\(.*\)/, "")} · {formatINR(c.pricePaise, { free: "Free" })}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Container>
  );
}
