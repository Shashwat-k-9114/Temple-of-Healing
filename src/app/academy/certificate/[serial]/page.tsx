import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Mark, JaaliPattern } from "@/components/art/motifs";
import { PrintButton } from "@/app/receipts/[paymentId]/print-button";

export const metadata: Metadata = { title: "Certificate of completion" };

/** Public verification page: anyone holding the serial can confirm what it certifies — completion only. */
export default async function CertificatePage({ params }: { params: Promise<{ serial: string }> }) {
  const { serial } = await params;
  const e = await prisma.courseEnrollment.findUnique({ where: { certificateSerial: serial }, include: { course: { include: { instructor: true } }, user: { select: { name: true } } } });
  if (!e || !e.completedAt) notFound();
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <div className="relative overflow-hidden rounded-[var(--radius-lg)] border-2 border-[var(--brass)] bg-[var(--ivory-50)] px-8 py-16 text-center text-[var(--ink)]">
        <JaaliPattern opacity={0.05} className="text-[var(--forest)]" />
        <div className="relative">
          <Mark size={44} className="mx-auto text-[var(--forest)]" />
          <p className="t-eyebrow mt-6">Temple Academy · Certificate of completion</p>
          <p className="mt-8 text-sm">This confirms that</p>
          <p className="mt-2 font-display text-4xl">{e.user.name ?? "A Temple Academy learner"}</p>
          <p className="mt-4 text-sm">completed the course</p>
          <p className="mt-2 font-display text-2xl italic">{e.course.title}</p>
          <p className="mt-6 text-sm text-[var(--ink-muted)]">{e.course.instructor ? `Instructor: ${e.course.instructor.displayName} · ` : ""}Completed {e.completedAt.toLocaleDateString("en-IN", { dateStyle: "long" })}</p>
          <p className="mt-8 text-xs tracking-[0.2em] text-[var(--brass-text)]">{serial}</p>
          <p className="mx-auto mt-6 max-w-md text-xs leading-relaxed text-[var(--ink-muted)]">This certificate records completion of a Temple Academy course. It is not an accredited, professional, clinical or medical qualification, and does not certify the holder to practise or treat others.</p>
        </div>
      </div>
      <div className="mt-6 text-center"><PrintButton /></div>
    </div>
  );
}
