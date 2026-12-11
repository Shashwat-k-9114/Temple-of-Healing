import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { toggleJourneyPublished, updateJourneyDay } from "@/lib/actions/admin-ops";
import { AdminTitle } from "../ui";
import { ActionForm, ActionButton } from "../actions-ui";

export const metadata = { title: "Admin · Journeys" };

export default async function AdminJourneys() {
  await requirePagePermission("journeys.edit");
  const journeys = await prisma.journey.findMany({ orderBy: { order: "asc" }, include: { days: { orderBy: { day: "asc" } }, _count: { select: { enrollments: true } }, enrollments: { where: { completedAt: { not: null } }, select: { id: true } } } });
  return (
    <div>
      <AdminTitle eyebrow="Editorial" title="Journeys" />
      <ul className="space-y-4">
        {journeys.map((j) => (
          <li key={j.id} className="surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-display text-xl">{j.title} <span className="text-sm text-[var(--atmo-muted)]">· {j.days.length} days · {j._count.enrollments} enrolled · {j.enrollments.length} completed{j.premium ? " · Plus" : ""}</span></p>
              <ActionButton action={toggleJourneyPublished.bind(null, j.id)} label={j.published ? "Unpublish" : "Publish"} />
            </div>
            <details className="mt-3"><summary className="cursor-pointer text-sm underline">Edit days</summary>
              <ol className="mt-4 space-y-4">
                {j.days.map((d) => (
                  <li key={d.id}>
                    <ActionForm action={updateJourneyDay} className="grid gap-2">
                      <input type="hidden" name="id" value={d.id} />
                      <p className="text-xs font-semibold uppercase tracking-widest text-[var(--atmo-muted)]">Day {d.day}</p>
                      <input name="title" defaultValue={d.title} className="field" aria-label={`Day ${d.day} title`} />
                      <textarea name="teaching" defaultValue={d.teaching} className="field !min-h-16" aria-label={`Day ${d.day} teaching`} />
                      <input name="reflectionPrompt" defaultValue={d.reflectionPrompt} className="field" aria-label={`Day ${d.day} prompt`} />
                      <button type="submit" className="btn btn-outline btn-sm w-fit">Save day {d.day}</button>
                    </ActionForm>
                  </li>
                ))}
              </ol>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
