"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <ul className="flex items-center gap-1">
      {links.map((l) => {
        const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
        return (
          <li key={l.href}>
            <Link
              href={l.href}
              aria-current={active ? "page" : undefined}
              className={`relative rounded-full px-3 py-2 text-[0.9rem] transition-colors ${active ? "text-[var(--atmo-ink)]" : "text-[var(--atmo-muted)] hover:text-[var(--atmo-ink)]"}`}
            >
              {l.label}
              {active && <span className="absolute inset-x-3 -bottom-[1px] h-px bg-[var(--brass)]" aria-hidden="true" />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
