import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { CATEGORY_LABELS } from "@content/schema/technique";
import { categoryToSlug } from "@/lib/content/techniques";
import { PublishToggleButton } from "@/components/publish-toggle-button";

export const metadata: Metadata = { title: "Admin · Content review" };

export default async function AdminPage() {
  // Authorization is enforced server-side in two places: proxy.ts (route-level
  // redirect for non-admins) and every admin server action (role re-checked
  // before any mutation) — this page never trusts the client.
  const techniques = await prisma.technique.findMany({ orderBy: { sourceSequence: "asc" } });
  const importCount = await prisma.contentImport.count();

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass-600">Editorial admin</p>
          <h1 className="mt-2 font-display text-3xl text-ink-900">Content review</h1>
        </div>
        <Link
          href="/admin/import"
          className="rounded-md border border-ink-500/30 px-4 py-2 text-sm font-medium text-ink-700 hover:border-ink-500"
        >
          Import status ({importCount} run{importCount === 1 ? "" : "s"})
        </Link>
      </div>

      <div className="mt-8 overflow-x-auto rounded-lg border border-[var(--color-line)]">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-parchment-200 text-left font-mono text-xs uppercase tracking-wide text-ink-500">
            <tr>
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Source version</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-line)]">
            {techniques.map((t) => (
              <tr key={t.id}>
                <td className="px-4 py-3 text-ink-400">{t.sourceSequence}</td>
                <td className="px-4 py-3">
                  <Link href={`/library/${t.slug}`} className="font-medium text-ink-900 hover:text-brass-600">
                    {t.name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-ink-500">{CATEGORY_LABELS[categoryToSlug(t.category)]}</td>
                <td className="px-4 py-3 font-mono text-xs text-ink-400">{t.sourceVersion}</td>
                <td className="px-4 py-3">
                  <PublishToggleButton techniqueId={t.id} publishState={t.publishState} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
