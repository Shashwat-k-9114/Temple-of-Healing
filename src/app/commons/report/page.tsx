import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/authz";
import { Container } from "@/components/ui/kit";
import { ReportForm } from "./report-form";

export const metadata: Metadata = { title: "Report a concern" };

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ type?: string; id?: string }> }) {
  const { type, id } = await searchParams;
  const viewer = await getViewer();
  if (!viewer) redirect(`/sign-in?callbackUrl=${encodeURIComponent(`/commons/report?type=${type}&id=${id}`)}`);
  return (
    <Container width="text" className="pb-24 pt-10 md:pt-16">
      <p className="t-eyebrow">Safety</p>
      <h1 className="t-title mt-3">Report a concern</h1>
      <p className="mt-3 text-[var(--atmo-muted)]">Reports are confidential and reviewed by our moderation team. If someone is in immediate danger, call 112.</p>
      <div className="mt-8"><ReportForm targetType={type ?? "post"} targetId={id ?? ""} /></div>
    </Container>
  );
}
