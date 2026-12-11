import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { createCampaign } from "@/lib/actions/content";
import { isEnabled } from "@/lib/platform/flags";
import { Notice } from "@/components/ui/kit";
import { AdminTitle, Table, td } from "../ui";
import { ActionForm } from "../actions-ui";

export const metadata = { title: "Admin · Distribution" };

export default async function AdminDistribution() {
  await requirePagePermission("distribution.manage");
  const [campaigns, variants, apiOn] = await Promise.all([
    prisma.campaign.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { variants: true } } } }),
    prisma.distributionVariant.findMany({ orderBy: [{ scheduledFor: "asc" }, { createdAt: "desc" }], take: 100, include: { content: { select: { title: true, id: true } } } }),
    isEnabled("social_publishing_api"),
  ]);
  return (
    <div className="space-y-10">
      <AdminTitle eyebrow="Editorial" title="Distribution workspace" />
      <Notice tone={apiOn ? "info" : "caution"}>{apiOn ? "Social publishing API flag is on, but no platform credentials are configured — variants are still exported for manual posting." : "Direct publishing to Instagram, YouTube, Spotify, LinkedIn, Pinterest and WhatsApp needs per-platform API credentials and app review. Until then, variants are prepared, approved and exported with UTM-tracked links."}</Notice>
      <section>
        <h2 className="t-heading">Campaigns</h2>
        <ul className="mt-3 space-y-1 text-sm">{campaigns.map((c) => <li key={c.id}>{c.name} <span className="text-[var(--atmo-muted)]">· utm_campaign={c.utmCampaign} · {c._count.variants} variants</span></li>)}</ul>
        <ActionForm action={createCampaign} className="mt-4 flex flex-wrap gap-2" success="Campaign created."><input name="name" required placeholder="Campaign name" className="field max-w-xs" aria-label="Campaign name" /><input name="goal" placeholder="Goal (optional)" className="field max-w-xs" aria-label="Goal" /><button type="submit" className="btn btn-outline">Create</button></ActionForm>
      </section>
      <section>
        <h2 className="t-heading">Editorial calendar</h2>
        <div className="mt-4"><Table head={["When", "Channel", "Piece", "Status"]} empty={variants.length === 0}>
          {variants.map((v) => <tr key={v.id}><td className={td}>{v.scheduledFor?.toLocaleString("en-IN") ?? "unscheduled"}</td><td className={td}>{v.channel} · {v.format}</td><td className={td}><Link href={`/admin/content/${v.content.id}`} className="underline">{v.content.title}</Link></td><td className={td}>{v.status}</td></tr>)}
        </Table></div>
      </section>
    </div>
  );
}
