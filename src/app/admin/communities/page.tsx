import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { createCommunity } from "@/lib/actions/admin-ops";
import { AdminTitle, Table, td } from "../ui";
import { ActionForm } from "../actions-ui";

export const metadata = { title: "Admin · Communities" };

export default async function AdminCommunities() {
  await requirePagePermission("moderation.act");
  const communities = await prisma.community.findMany({ include: { _count: { select: { members: true, posts: true } } }, orderBy: { name: "asc" } });
  return (
    <div className="space-y-10">
      <AdminTitle eyebrow="Community" title="Communities" />
      <Table head={["Community", "Topic", "Members", "Posts"]}>{communities.map((c) => <tr key={c.id}><td className={td}><Link href={`/commons/c/${c.slug}`} className="underline">{c.name}</Link></td><td className={td}>{c.topic}</td><td className={td}>{c._count.members}</td><td className={td}>{c._count.posts}</td></tr>)}</Table>
      <section>
        <h2 className="t-heading">New community</h2>
        <ActionForm action={createCommunity} className="mt-4 grid max-w-2xl gap-3" success="Community created.">
          <input name="name" required placeholder="Name" className="field" aria-label="Name" />
          <input name="topic" required placeholder="Topic (one word)" className="field" aria-label="Topic" />
          <textarea name="description" required placeholder="Description" className="field !min-h-16" aria-label="Description" />
          <textarea name="rules" required placeholder="Rules, one per line" className="field" aria-label="Rules" />
          <button type="submit" className="btn btn-primary w-fit">Create</button>
        </ActionForm>
      </section>
    </div>
  );
}
