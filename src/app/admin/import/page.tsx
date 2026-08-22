import type { Metadata } from "next";
import { diffTechniqueImport } from "@/lib/content/apply-import";
import { ApplyImportButton } from "@/components/apply-import-button";
import techniques from "@content/generated/techniques.json";
import importReport from "@content/generated/import-report.json";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Admin · Import status" };

export default async function AdminImportPage() {
  const diff = await diffTechniqueImport(techniques as never);
  const added = diff.filter((d) => d.kind === "added");
  const changed = diff.filter((d) => d.kind === "changed");
  const removed = diff.filter((d) => d.kind === "removed");
  const unchanged = diff.filter((d) => d.kind === "unchanged");

  const pastImports = await prisma.contentImport.findMany({ orderBy: { createdAt: "desc" }, take: 10 });

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass-600">Editorial admin</p>
      <h1 className="mt-2 font-display text-3xl text-ink-900">Content import status</h1>

      <div className="mt-6 rounded-lg border border-[var(--color-line)] bg-parchment-50 p-5">
        <p className="font-mono text-xs uppercase tracking-wide text-ink-400">Latest generated report</p>
        <p className="mt-2 text-sm text-ink-700">
          Source: {importReport.sourceDocument} · Version: {importReport.sourceVersion} · Status:{" "}
          <span className={importReport.status === "PASSED" ? "text-teal-600" : "text-ember-600"}>{importReport.status}</span>
        </p>
        <p className="mt-1 text-sm text-ink-500">
          {importReport.totalTechniques} techniques · physical {importReport.categoryCounts.physical}, mental{" "}
          {importReport.categoryCounts.mental}, emotional &amp; spiritual {importReport.categoryCounts.emotional_spiritual}
        </p>
        {importReport.errors.length > 0 && (
          <ul className="mt-2 list-disc pl-5 text-sm text-ember-600">
            {importReport.errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        )}
        {importReport.warnings.length > 0 && (
          <ul className="mt-2 list-disc pl-5 text-sm text-brass-600">
            {importReport.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <DiffStat label="Added" count={added.length} tone="teal" />
        <DiffStat label="Changed" count={changed.length} tone="brass" />
        <DiffStat label="Unchanged" count={unchanged.length} tone="ink" />
        <DiffStat label="Removed" count={removed.length} tone="ember" />
      </div>

      {(added.length > 0 || changed.length > 0 || removed.length > 0) && (
        <div className="mt-6 space-y-4">
          {added.length > 0 && <DiffList title="New techniques" entries={added} />}
          {changed.length > 0 && <DiffList title="Changed techniques" entries={changed} />}
          {removed.length > 0 && <DiffList title="No longer in source (will remain published unless removed manually)" entries={removed} />}
        </div>
      )}

      <div className="mt-8">
        {importReport.status !== "PASSED" ? (
          <p className="text-sm text-ember-600">Cannot apply: the generated report did not pass validation.</p>
        ) : (
          <ApplyImportButton />
        )}
      </div>

      <section className="mt-12">
        <h2 className="font-display text-xl text-ink-900">Import history</h2>
        {pastImports.length === 0 ? (
          <p className="mt-2 text-sm text-ink-400">No imports have been applied to this database yet.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm text-ink-500">
            {pastImports.map((imp) => (
              <li key={imp.id}>
                {imp.createdAt.toLocaleString()} — {imp.totalTechniques} techniques — {imp.status}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function DiffStat({ label, count, tone }: { label: string; count: number; tone: "teal" | "brass" | "ink" | "ember" }) {
  const toneClass = { teal: "text-teal-600", brass: "text-brass-600", ink: "text-ink-500", ember: "text-ember-600" }[tone];
  return (
    <div className="rounded-lg border border-[var(--color-line)] bg-parchment-50 p-4 text-center">
      <p className={`font-display text-2xl ${toneClass}`}>{count}</p>
      <p className="mt-1 font-mono text-xs uppercase tracking-wide text-ink-400">{label}</p>
    </div>
  );
}

function DiffList({ title, entries }: { title: string; entries: { slug: string; name: string }[] }) {
  return (
    <div>
      <h3 className="font-mono text-xs uppercase tracking-wide text-ink-400">{title}</h3>
      <ul className="mt-2 space-y-1 text-sm text-ink-700">
        {entries.map((e) => (
          <li key={e.slug}>{e.name}</li>
        ))}
      </ul>
    </div>
  );
}
