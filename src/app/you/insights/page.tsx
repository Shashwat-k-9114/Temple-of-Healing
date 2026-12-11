import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getViewer } from "@/lib/authz";
import { Container, EmptyState } from "@/components/ui/kit";
import { DeleteCheckIn } from "./delete-check-in";

export const metadata: Metadata = { title: "Check-ins" };
const MOOD = ["", "Heavy", "Low", "Steady", "Light", "Bright"];
const ENERGY = ["", "Depleted", "Tired", "Even", "Awake", "Vital"];

export default async function InsightsPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in?callbackUrl=/you/insights");
  const checkIns = await prisma.moodCheckIn.findMany({ where: { userId: viewer.id }, orderBy: { createdAt: "desc" }, take: 120 });
  return (
    <Container width="narrow" className="pb-24 pt-10 md:pt-16">
      <Link href="/you" className="t-eyebrow hover:underline">
        You
      </Link>
      <h1 className="t-title mt-3">Check-ins</h1>
      <p className="mt-2 text-[var(--atmo-muted)]">Exactly what you noted — nothing inferred. For summaries alongside your journal, see <Link className="underline" href="/journal/insights">Journal summaries</Link>.</p>
      {checkIns.length === 0 ? (
        <div className="mt-10">
          <EmptyState title="No check-ins yet." body="You can note your mood and energy from Today." action={<Link href="/today" className="btn btn-primary">Go to Today</Link>} />
        </div>
      ) : (
        <ul className="mt-10 divide-y hairline border-y hairline">
          {checkIns.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-4 py-3 text-sm">
              <span className="tabular-nums text-[var(--atmo-muted)]">{c.createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
              <span>
                Mood: {MOOD[c.mood]}
                {c.energy ? ` · Energy: ${ENERGY[c.energy]}` : ""}
              </span>
              <DeleteCheckIn id={c.id} />
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
