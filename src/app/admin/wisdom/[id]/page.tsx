import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/authz-page";
import { updateTechniqueEvidence, addReference, verifyReference, removeReference } from "@/lib/actions/admin-ops";
import { EVIDENCE_META } from "@/components/ui/kit";
import { AdminTitle } from "../../ui";
import { ActionForm, ActionButton } from "../../actions-ui";

export const metadata = { title: "Admin · Technique" };

export default async function AdminTechnique({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("evidence.review");
  const { id } = await params;
  const t = await prisma.technique.findUnique({ where: { id }, include: { references: { orderBy: { createdAt: "asc" } }, reviews: { orderBy: { createdAt: "desc" } } } });
  if (!t) notFound();
  return (
    <div className="max-w-4xl space-y-12">
      <AdminTitle eyebrow="Wisdom & evidence" title={t.name}><Link href={`/library/${t.slug}`} className="btn btn-outline btn-sm">View public page</Link></AdminTitle>
      <section>
        <h2 className="t-heading">References</h2>
        <ol className="mt-4 space-y-3 text-sm">
          {t.references.map((r) => (
            <li key={r.id} className="surface p-3">
              <p>{r.citation}</p>
              <p className="mt-1 text-xs text-[var(--atmo-muted)]">{r.kind} · {r.verifiedAt ? `verified ${r.verifiedAt.toLocaleDateString("en-IN")}` : "not yet verified"}{r.url ? <> · <a href={r.url} className="underline" target="_blank" rel="noopener noreferrer">link</a></> : null}</p>
              <div className="mt-2 flex gap-2">{!r.verifiedAt && <ActionButton action={verifyReference.bind(null, r.id)} label="Mark verified" />}<ActionButton action={removeReference.bind(null, r.id)} label="Remove" className="btn btn-quiet btn-sm" confirmText="Remove this reference?" /></div>
            </li>
          ))}
          {t.references.length === 0 && <li className="text-[var(--atmo-muted)]">No references yet. Research-based classifications require at least one.</li>}
        </ol>
        <ActionForm action={addReference} className="surface mt-4 grid gap-3 p-4 sm:grid-cols-[1fr_10rem]" success="Reference added.">
          <input type="hidden" name="techniqueId" value={t.id} />
          <div className="sm:col-span-2"><label className="label" htmlFor="citation">Full citation</label><textarea id="citation" name="citation" required className="field !min-h-16" placeholder="Author(s). Title. Journal. Year;Vol(Issue):pages." /></div>
          <div><label className="label" htmlFor="url">URL / DOI link</label><input id="url" name="url" type="url" className="field" /></div>
          <div><label className="label" htmlFor="kind">Kind</label><select id="kind" name="kind" className="field"><option value="review">Systematic review</option><option value="study">Study</option><option value="guideline">Guideline</option><option value="historical">Historical source</option><option value="other">Other</option></select></div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="verified" className="h-4 w-4" /> I have read this source and confirm it says what the summary claims</label>
          <div className="sm:col-span-2"><button type="submit" className="btn btn-outline btn-sm">Add reference</button></div>
        </ActionForm>
      </section>
      <section>
        <h2 className="t-heading">Classification & editorial fields</h2>
        <ActionForm action={updateTechniqueEvidence} className="mt-4 space-y-4" success="Saved and recorded in the editorial history.">
          <input type="hidden" name="id" value={t.id} />
          <div><label className="label" htmlFor="evidenceLevel">Evidence classification</label><select id="evidenceLevel" name="evidenceLevel" defaultValue={t.evidenceLevel} className="field">{Object.entries(EVIDENCE_META).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}</select></div>
          <div><label className="label" htmlFor="evidenceSummary">Evidence summary (what research does and doesn&apos;t show)</label><textarea id="evidenceSummary" name="evidenceSummary" defaultValue={t.evidenceSummary ?? ""} className="field" /></div>
          <div><label className="label" htmlFor="evidenceLimitations">Limitations of the research</label><textarea id="evidenceLimitations" name="evidenceLimitations" defaultValue={t.evidenceLimitations ?? ""} className="field !min-h-20" /></div>
          <div><label className="label" htmlFor="culturalContext">Cultural significance & history</label><textarea id="culturalContext" name="culturalContext" defaultValue={t.culturalContext ?? ""} className="field" /></div>
          <div><label className="label" htmlFor="practitionerQualifications">Appropriate practitioner qualifications</label><textarea id="practitionerQualifications" name="practitionerQualifications" defaultValue={t.practitionerQualifications ?? ""} className="field !min-h-20" /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="supervisionRequired" defaultChecked={t.supervisionRequired} className="h-4 w-4" /> Requires a qualified practitioner</label>
          <div><label className="label" htmlFor="notes">Reason for change (recorded publicly in the history)</label><input id="notes" name="notes" required minLength={5} className="field" /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="markReviewed" className="h-4 w-4" /> Mark as reviewed today</label>
          <button type="submit" className="btn btn-primary">Save</button>
        </ActionForm>
      </section>
      <section>
        <h2 className="t-heading">Editorial history</h2>
        <ul className="mt-4 space-y-2 border-l hairline pl-4 text-sm">{t.reviews.map((r) => <li key={r.id}><span className="text-[var(--atmo-muted)]">{r.createdAt.toLocaleString("en-IN")}</span> — {r.action.replace(/_/g, " ")}{r.fromValue && r.toValue ? ` (${r.fromValue} → ${r.toValue})` : ""}{r.notes ? `: ${r.notes}` : ""}</li>)}</ul>
      </section>
    </div>
  );
}
