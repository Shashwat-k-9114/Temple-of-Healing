"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconDiscover, IconGuide, IconSanctuary, IconToday, IconYou } from "@/components/ui/icons";

const HIDDEN_PREFIXES = ["/practice/", "/admin", "/pro", "/checkout", "/bookings/room"];

export function TabBar({ labels }: { labels: { today: string; sanctuary: string; guide: string; discover: string; you: string } }) {
  const pathname = usePathname();
  if (HIDDEN_PREFIXES.some((p) => pathname.startsWith(p))) return null;

  const tabs = [
    { href: "/today", label: labels.today, Icon: IconToday, match: ["/today"] },
    { href: "/sanctuary", label: labels.sanctuary, Icon: IconSanctuary, match: ["/sanctuary", "/journeys"] },
    { href: "/guide", label: labels.guide, Icon: IconGuide, match: ["/guide"] },
    { href: "/discover", label: labels.discover, Icon: IconDiscover, match: ["/discover", "/library", "/experts", "/studios", "/academy", "/experiences", "/commons"] },
    { href: "/you", label: labels.you, Icon: IconYou, match: ["/you", "/journal", "/bookings", "/membership", "/settings", "/dashboard"] },
  ];

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t hairline bg-[color-mix(in_oklab,var(--atmo-bg)_88%,transparent)] backdrop-blur-md lg:hidden"
      style={{ paddingBottom: "var(--safe-bottom)" }}
    >
      <ul className="mx-auto grid h-[var(--tabbar-h)] max-w-lg grid-cols-5">
        {tabs.map(({ href, label, Icon, match }) => {
          const active = match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-1 text-[0.68rem] font-medium tracking-wide transition-colors ${active ? "text-[var(--atmo-ink)]" : "text-[var(--atmo-muted)]"}`}
              >
                <span className="relative">
                  <Icon size={23} strokeWidth={active ? 1.8 : 1.4} />
                  {active && <span className="absolute -top-2 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[var(--brass)]" aria-hidden="true" />}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
