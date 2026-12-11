import { prisma } from "@/lib/prisma";
import { DistributionForm, CopyButton } from "./distribution-form";

export async function DistributionPanel({ contentId, canApprove }: { contentId: string; canApprove: boolean }) {
  const [item, variants, campaigns] = await Promise.all([
    prisma.contentItem.findUniqueOrThrow({ where: { id: contentId } }),
    prisma.distributionVariant.findMany({ where: { contentId }, orderBy: { createdAt: "desc" }, include: { campaign: true } }),
    prisma.campaign.findMany({ orderBy: { createdAt: "desc" } }),
  ]);
  const csv = ["channel,format,scheduled_for,status,caption,hashtags,url", ...variants.map((v) => [v.channel, v.format, v.scheduledFor?.toISOString() ?? "", v.status, JSON.stringify(v.caption), v.hashtags.map((h) => `#${h}`).join(" "), v.utmUrl].join(","))].join("\n");
  return (
    <div className="space-y-10">
      <section>
        <h2 className="t-heading">Prepare a variant</h2>
        <p className="mt-1 text-sm text-[var(--atmo-muted)]">Direct publishing to social platforms needs each platform&apos;s API credentials and approval. Until those are connected, variants are prepared here with tracked links and exported for posting.</p>
        <div className="mt-5"><DistributionForm contentId={item.id} title={item.title} summary={item.summary} campaigns={campaigns.map((c) => ({ id: c.id, name: c.name }))} /></div>
      </section>
      <section>
        <div className="flex items-end justify-between gap-3">
          <h2 className="t-heading">Variants</h2>
          {variants.length > 0 && <a className="btn btn-outline btn-sm" download={`${item.slug}-distribution.csv`} href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`}>Export CSV</a>}
        </div>
        {variants.length === 0 ? <p className="mt-3 text-sm text-[var(--atmo-muted)]">None yet.</p> : (
          <ul className="mt-4 space-y-3">
            {variants.map((v) => (
              <li key={v.id} className="surface p-4 text-sm">
                <p className="flex flex-wrap items-center gap-2"><strong className="capitalize">{v.channel.replace("_", " ")}</strong> · {v.format} {v.scheduledFor && `· ${v.scheduledFor.toLocaleString("en-IN")}`} <span className="badge">{v.status}</span>{v.campaign && <span className="badge">{v.campaign.name}</span>}</p>
                <p className="mt-2 whitespace-pre-line">{v.caption}</p>
                {v.hashtags.length > 0 && <p className="mt-1 text-[var(--atmo-muted)]">{v.hashtags.map((h) => `#${h}`).join(" ")}</p>}
                <p className="mt-2 break-all text-xs text-[var(--atmo-muted)]">{v.utmUrl}</p>
                <div className="mt-3 flex gap-2"><CopyButton text={`${v.caption}\n\n${v.hashtags.map((h) => `#${h}`).join(" ")}\n${v.utmUrl}`} />{canApprove && v.status === "draft" && <ApproveVariant id={v.id} />}</div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

import { ApproveVariant } from "./distribution-form";
