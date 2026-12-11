import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { decideExpert, decideCredential } from "@/lib/actions/admin-ops";
import { Notice } from "@/components/ui/kit";
import { AdminTitle } from "../../ui";
import { ActionForm } from "../../actions-ui";

export const metadata = { title: "Admin · Review expert" };

export default async function AdminExpert({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("experts.verify");
  const { id } = await params;
  const e = await prisma.expertProfile.findUnique({ where: { id }, include: { credentials: { orderBy: { createdAt: "asc" } }, services: true } });
  if (!e) notFound();
  return (
    <div className="max-w-4xl space-y-10">
      <AdminTitle eyebrow="Expert verification" title={e.displayName}><Link href={`/experts/${e.slug}`} className="btn btn-outline btn-sm">Preview storefront</Link></AdminTitle>
      {e.isDemo && <Notice tone="demo">Demonstration profile — not a real person.</Notice>}
      <section className="grid gap-4 text-sm sm:grid-cols-2">
        <div><p className="label">Status</p><p className="capitalize">{e.status.toLowerCase().replace("_", " ")}</p></div>
        <div><p className="label">Category</p><p>{e.kind === "REGULATED_CLINICAL" ? "Regulated healthcare professional" : "Wellbeing professional"} · {e.profession}</p></div>
        <div className="sm:col-span-2"><p className="label">Headline</p><p>{e.headline}</p></div>
        <div className="sm:col-span-2"><p className="label">Bio</p><p className="whitespace-pre-line">{e.bio}</p></div>
        <div><p className="label">Languages</p><p>{e.languages.join(", ")}</p></div>
        <div><p className="label">Services</p><p>{e.services.map((s) => s.title).join(", ") || "—"}</p></div>
      </section>
      <Notice tone="caution" title="Review checklist">Check registration numbers against the issuing council&apos;s public register where one exists (for example RCI, NMC/State Medical Councils, NCISM, NCH). Reject profiles that promise cures or discourage medical treatment. Never accept payment in exchange for verification.</Notice>
      <section>
        <h2 className="t-heading">Credentials</h2>
        <ul className="mt-4 space-y-4">
          {e.credentials.map((c) => (
            <li key={c.id} className="surface p-4 text-sm">
              <p className="font-medium">{c.title} <span className="badge ml-2">{c.status.toLowerCase()}</span></p>
              <p className="text-[var(--atmo-muted)]">{c.type} · {c.issuer}{c.issuedYear ? ` · ${c.issuedYear}` : ""}{c.registrationNumber ? ` · No. ${c.registrationNumber}` : ""}</p>
              {c.documentAssetId ? <a href={`/api/media/${c.documentAssetId}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block underline">Open document (access is logged)</a> : <p className="mt-2 text-[var(--atmo-muted)]">No document attached.</p>}
              <ActionForm action={decideCredential} className="mt-3 flex flex-wrap items-end gap-2" success="Recorded.">
                <input type="hidden" name="id" value={c.id} />
                <label className="sr-only" htmlFor={`n-${c.id}`}>Notes</label>
                <input id={`n-${c.id}`} name="notes" placeholder="Notes (shown to the expert)" className="field !min-h-9 max-w-xs text-sm" defaultValue={c.reviewNotes ?? ""} />
                <button name="status" value="ACCEPTED" className="btn btn-outline btn-sm">Accept</button>
                <button name="status" value="REJECTED" className="btn btn-danger btn-sm">Reject</button>
              </ActionForm>
            </li>
          ))}
          {e.credentials.length === 0 && <li className="text-sm text-[var(--atmo-muted)]">No credentials submitted.</li>}
        </ul>
      </section>
      <section>
        <h2 className="t-heading">Decision</h2>
        <ActionForm action={decideExpert} className="mt-4 space-y-3" success="Decision recorded and the professional notified.">
          <input type="hidden" name="id" value={e.id} />
          <label className="label" htmlFor="reason">Reason / note to the professional</label>
          <textarea id="reason" name="reason" className="field !min-h-20" defaultValue={e.statusReason ?? ""} />
          <div className="flex flex-wrap gap-2">
            <button name="decision" value="start_review" className="btn btn-outline btn-sm">Start review</button>
            <button name="decision" value="verify" className="btn btn-primary btn-sm">Verify</button>
            <button name="decision" value="reject" className="btn btn-danger btn-sm">Reject</button>
            <button name="decision" value="suspend" className="btn btn-danger btn-sm">Suspend</button>
            {e.status === "SUSPENDED" && <button name="decision" value="reinstate" className="btn btn-outline btn-sm">Reinstate</button>}
          </div>
        </ActionForm>
      </section>
    </div>
  );
}
