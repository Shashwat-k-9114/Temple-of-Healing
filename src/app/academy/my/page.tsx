import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { Container, EmptyState, Notice } from "@/components/ui/kit";

export const metadata: Metadata = { title: "My learning" };

export default async function MyLearning({ searchParams }: { searchParams: Promise<{ enrolled?: string }> }) {
  const { enrolled } = await searchParams;
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in?callbackUrl=/academy/my");
  const list = await prisma.courseEnrollment.findMany({ where: { userId: viewer.id }, include: { course: true, _count: { select: { progress: true } } }, orderBy: { enrolledAt: "desc" } });
  return (
    <Container width="narrow" className="pb-24 pt-10 md:pt-16">
      <p className="t-eyebrow">Temple Academy</p>
      <h1 className="t-title mt-3">My learning</h1>
      {enrolled && <div className="mt-6"><Notice title="You're enrolled.">Begin whenever you like.</Notice></div>}
      {list.length === 0 ? <div className="mt-10"><EmptyState title="No courses yet." action={<Link href="/academy" className="btn btn-primary">Browse courses</Link>} /></div> : (
        <ul className="mt-10 divide-y hairline border-y hairline">
          {list.map((e) => (
            <li key={e.id}><Link href={`/academy/${e.course.slug}`} className="flex items-center justify-between gap-4 py-4"><span className="font-display text-xl">{e.course.title}</span><span className="text-sm text-[var(--atmo-muted)]">{e.completedAt ? "Completed" : `${e._count.progress} lessons done`}</span></Link></li>
          ))}
        </ul>
      )}
    </Container>
  );
}
