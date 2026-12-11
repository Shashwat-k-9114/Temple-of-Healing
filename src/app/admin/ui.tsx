import type { ReactNode } from "react";

export function AdminTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="t-eyebrow">{eyebrow}</p>}
        <h1 className="mt-1 font-display text-3xl">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Table({ head, children, empty }: { head: string[]; children: ReactNode; empty?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-[var(--radius-md)] border hairline">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <thead className="bg-[color-mix(in_oklab,var(--atmo-ink)_4%,transparent)] text-xs uppercase tracking-[0.1em] text-[var(--atmo-muted)]">
          <tr>{head.map((h) => <th key={h} scope="col" className="px-3 py-2.5 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y hairline">{children}</tbody>
      </table>
      {empty && <p className="px-3 py-6 text-center text-sm text-[var(--atmo-muted)]">Nothing here.</p>}
    </div>
  );
}

export const td = "px-3 py-2.5 align-top";
