import Link from "next/link";
import { signOut } from "@/lib/auth";
import { getViewer } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { getT } from "@/lib/i18n/server";
import { Wordmark } from "@/components/art/motifs";
import { IconBell, IconSearch } from "@/components/ui/icons";
import { NavLinks } from "@/components/shell/nav-links";

export async function AppHeader() {
  const [viewer, { t }] = await Promise.all([getViewer(), getT()]);
  const [unread, expert] = viewer
    ? await Promise.all([
        prisma.notification.count({ where: { userId: viewer.id, readAt: null } }),
        prisma.expertProfile.findUnique({ where: { userId: viewer.id }, select: { id: true } }),
      ])
    : [0, null];

  const primary = [
    { href: "/today", label: t("nav.today") },
    { href: "/sanctuary", label: t("nav.sanctuary") },
    { href: "/journeys", label: t("nav.journeys") },
    { href: "/library", label: t("nav.wisdom") },
    { href: "/guide", label: t("nav.guide") },
    { href: "/experts", label: t("nav.experts") },
    { href: "/discover", label: t("nav.discover") },
  ];

  return (
    <header className="sticky top-0 z-40 border-b hairline bg-[color-mix(in_oklab,var(--atmo-bg)_86%,transparent)] backdrop-blur-md supports-[backdrop-filter]:bg-[color-mix(in_oklab,var(--atmo-bg)_72%,transparent)]">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-3 min-[360px]:px-4 sm:gap-4 sm:px-6 lg:h-16">
        <Link href={viewer ? "/today" : "/"} className="min-w-0 shrink rounded-md text-[var(--atmo-ink)]" aria-label="Temple of Healing — home">
          <Wordmark />
        </Link>

        <nav aria-label="Primary" className="ml-6 hidden flex-1 lg:block">
          <NavLinks links={primary} />
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <Link href="/search" className="btn btn-quiet h-10 w-10 !p-0" aria-label={t("nav.search")}>
            <IconSearch size={20} />
          </Link>
          {viewer && (
            <Link href="/notifications" className="btn btn-quiet relative h-10 w-10 !p-0" aria-label={`${t("nav.notifications")}${unread ? ` (${unread} unread)` : ""}`}>
              <IconBell size={20} />
              {unread > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[var(--earth)]" aria-hidden="true" />}
            </Link>
          )}
          {viewer ? (
            <details className="relative hidden lg:block">
              <summary className="btn btn-outline btn-sm cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <span className="max-w-[10rem] truncate">{viewer.name ?? viewer.email ?? t("nav.you")}</span>
              </summary>
              <div className="surface absolute right-0 mt-2 w-60 p-2 shadow-[var(--shadow-lift)]">
                <MenuLink href="/you">{t("nav.you")}</MenuLink>
                <MenuLink href="/journal">{t("nav.journal")}</MenuLink>
                <MenuLink href="/bookings">Bookings</MenuLink>
                <MenuLink href="/membership">{t("nav.membership")}</MenuLink>
                <div className="my-1 border-t hairline" />
                <MenuLink href={expert ? "/pro" : "/pro/apply"}>{expert ? "Professional dashboard" : t("nav.forPros")}</MenuLink>
                {viewer.permissions.has("admin.access") && <MenuLink href="/admin">{t("nav.admin")}</MenuLink>}
                <div className="my-1 border-t hairline" />
                <form
                  action={async () => {
                    "use server";
                    await signOut({ redirectTo: "/" });
                  }}
                >
                  <button type="submit" className="w-full rounded-md px-3 py-2 text-left text-sm hover:bg-[color-mix(in_oklab,var(--atmo-ink)_6%,transparent)]">
                    {t("nav.signOut")}
                  </button>
                </form>
              </div>
            </details>
          ) : (
            <Link href="/sign-in" className="btn btn-primary btn-sm ml-1 shrink-0">
              {t("nav.signIn")}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="block rounded-md px-3 py-2 text-sm hover:bg-[color-mix(in_oklab,var(--atmo-ink)_6%,transparent)]">
      {children}
    </Link>
  );
}
