import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { TYPE_LABEL } from "@/lib/content/studios";
import { Notice } from "@/components/ui/kit";
import { requireExpert } from "../lib";

export const metadata: Metadata = { title: "Content" };

export default async function ProStudio() {
  const { viewer, expert } = await requireExpert();
  const items = await prisma.contentItem.findMany({ where: { authorId: viewer.id }, orderBy: { updatedAt: "desc" } });
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="t-eyebrow">Content</p>
          <h1 className="t-title mt-2">Your studio</h1>
          <p className="mt-2 text-sm text-[var(--atmo-muted)]">Articles, audio, video and carousels. Everything passes editorial review before it&apos;s published.</p>
        </div>
        {expert.status === "VERIFIED" && <Link href="/pro/studio/new" className="btn btn-primary">New piece</Link>}
      </div>
      {expert.status !== "VERIFIED" && <div className="mt-6"><Notice tone="caution">You can publish once your profile is verified.</Notice></div>}
      <ul className="mt-8 divide-y hairline border-y hairline">
        {items.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <Link href={`/pro/studio/${i.id}`} className="min-w-0"><span className="block font-display text-lg">{i.title}</span><span className="text-sm text-[var(--atmo-muted)]">{TYPE_LABEL[i.type]} · {i.views} views</span></Link>
            <span className="flex items-center gap-2"><span className="badge capitalize">{i.status.toLowerCase().replace("_", " ")}</span>{i.status === "PUBLISHED" && <Link href={`/pro/studio/${i.id}/distribute`} className="btn btn-quiet btn-sm">Distribute</Link>}</span>
          </li>
        ))}
        {items.length === 0 && <li className="py-6 text-sm text-[var(--atmo-muted)]">No content yet.</li>}
      </ul>
    </div>
  );
}
