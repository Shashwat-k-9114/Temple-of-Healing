import Link from "next/link";
import { auth, signOut } from "@/lib/auth";
import { GuideAvatar } from "./guide-avatar";
import { MobileNav, type NavLink } from "./mobile-nav";

async function SignOutButton() {
  return (
    <form
      action={async () => {
        "use server";
        await signOut({ redirectTo: "/" });
      }}
    >
      <button type="submit" className="text-sm font-mono uppercase tracking-wide text-ink-500 hover:text-ink-900 transition-colors">
        Sign out
      </button>
    </form>
  );
}

export async function SiteHeader() {
  const session = await auth();

  const links: NavLink[] = [
    { href: "/library", label: "Library" },
    { href: "/guided", label: "Guided Discovery" },
    ...(session ? [{ href: "/dashboard", label: "Dashboard" }] : []),
    ...(session ? [{ href: "/journal", label: "Journal" }] : []),
    ...(session ? [{ href: "/readings", label: "Readings" }] : []),
    ...(session ? [{ href: "/settings", label: "Settings" }] : []),
    ...(session?.user.role === "ADMIN" ? [{ href: "/admin", label: "Admin" }] : []),
  ];

  return (
    <header className="relative z-30 border-b border-[var(--color-line)] bg-parchment-50/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2 shrink-0 sm:gap-3">
          <GuideAvatar variant="mark" className="h-9 w-9 sm:h-10 sm:w-10" />
          <span className="hidden font-display text-xl text-ink-900 sm:inline">Temple of Healing</span>
        </Link>

        <nav aria-label="Primary" className="hidden lg:flex items-center gap-6 font-mono text-xs uppercase tracking-wide text-ink-500">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="hover:text-ink-900 transition-colors">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          {session ? (
            <>
              <span className="hidden sm:inline text-sm text-ink-500">{session.user.name ?? session.user.email}</span>
              <SignOutButton />
            </>
          ) : (
            <Link
              href="/sign-in"
              className="rounded-md bg-brass-500 px-3 py-2 text-sm font-medium text-parchment-50 hover:bg-brass-600 transition-colors sm:px-4"
            >
              Sign in
            </Link>
          )}
          <MobileNav links={links} />
        </div>
      </div>
    </header>
  );
}
