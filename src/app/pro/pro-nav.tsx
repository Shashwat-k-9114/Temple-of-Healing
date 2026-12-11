"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/pro", "Overview"],
  ["/pro/bookings", "Appointments"],
  ["/pro/availability", "Availability"],
  ["/pro/services", "Services"],
  ["/pro/clients", "Clients"],
  ["/pro/studio", "Content"],
  ["/pro/courses", "Courses"],
  ["/pro/events", "Events"],
  ["/pro/analytics", "Analytics"],
  ["/pro/earnings", "Earnings"],
  ["/pro/profile", "Profile & verification"],
  ["/pro/plan", "Plan"],
  ["/pro/support", "Support"],
];

export function ProNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Professional" className="scrollbar-none -mx-4 flex gap-1 overflow-x-auto border-b hairline px-4 pb-3 lg:mx-0 lg:block lg:space-y-0.5 lg:border-0 lg:px-0">
      {LINKS.map(([href, label]) => {
        const active = href === "/pro" ? pathname === "/pro" : pathname.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`block shrink-0 rounded-md px-3 py-2 text-sm ${active ? "bg-[color-mix(in_oklab,var(--atmo-ink)_8%,transparent)] font-medium" : "text-[var(--atmo-muted)] hover:text-[var(--atmo-ink)]"}`}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
