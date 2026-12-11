import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { hasEntitlement } from "@/lib/commerce/entitlements";
import { DistributionPanel } from "@/components/studio/distribution-panel";
import { requireExpert } from "../../../lib";

export const metadata = { title: "Distribute" };

export default async function Distribute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { viewer, expert } = await requireExpert();
  const c = await prisma.contentItem.findUnique({ where: { id } });
  if (!c || c.authorId !== viewer.id) notFound();
  const allowed = expert.isDemo || (await hasEntitlement(viewer.id, "pro_distribution"));
  return (
    <div>
      <Link href={`/pro/studio/${c.id}`} className="t-eyebrow hover:underline">{c.title}</Link>
      <h1 className="t-title mt-2">Distribution workspace</h1>
      {allowed ? <div className="mt-8"><DistributionPanel contentId={c.id} canApprove={false} /></div> : <div className="mt-6"><p>The distribution workspace is part of the Studio plan.</p><Link href="/pro/plan" className="btn btn-primary mt-4">See plans</Link></div>}
    </div>
  );
}
