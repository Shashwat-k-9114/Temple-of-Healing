"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminNav({ groups }: { groups: { title: string; links: [string, string][] }[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Administration" className="space-y-6 text-sm">
      {groups.map((g) => (
        <div key={g.title}>
          <p className="mb-1.5 px-3 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-[var(--atmo-muted)]">{g.title}</p>
          <ul>
            {g.links.map(([href, label]) => {
              const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
              return (
                <li key={href}>
                  <Link href={href} aria-current={active ? "page" : undefined} className={`block rounded-md px-3 py-1.5 ${active ? "bg-[color-mix(in_oklab,var(--atmo-ink)_8%,transparent)] font-medium" : "text-[var(--atmo-muted)] hover:text-[var(--atmo-ink)]"}`}>
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
