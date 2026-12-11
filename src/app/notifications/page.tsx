import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getViewer, requireViewer } from "@/lib/authz";
import { Container, EmptyState } from "@/components/ui/kit";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in?callbackUrl=/notifications");
  const items = await prisma.notification.findMany({ where: { userId: viewer.id }, orderBy: { createdAt: "desc" }, take: 100 });
  async function markAll() {
    "use server";
    const v = await requireViewer();
    await prisma.notification.updateMany({ where: { userId: v.id, readAt: null }, data: { readAt: new Date() } });
    revalidatePath("/notifications");
    revalidatePath("/", "layout");
  }
  return (
    <Container width="narrow" className="pb-24 pt-10 md:pt-16">
      <div className="flex items-end justify-between gap-4"><h1 className="t-title">Notifications</h1>{items.some((i) => !i.readAt) && <form action={markAll}><button type="submit" className="btn btn-outline btn-sm">Mark all read</button></form>}</div>
      <p className="mt-2 text-sm text-[var(--atmo-muted)]">Only things that need you. We never send streak reminders or nudges designed to keep you scrolling.</p>
      {items.length === 0 ? <div className="mt-10"><EmptyState title="All quiet." /></div> : (
        <ul className="mt-8 divide-y hairline border-y hairline">
          {items.map((n) => (
            <li key={n.id}><Link href={n.href ?? "#"} className="flex items-start gap-3 py-4"><span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${n.readAt ? "bg-transparent" : "bg-[var(--earth)]"}`} aria-label={n.readAt ? undefined : "Unread"} /><span><span className="block">{n.title}</span><span className="text-xs text-[var(--atmo-muted)]">{n.createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span></span></Link></li>
          ))}
        </ul>
      )}
    </Container>
  );
}
