import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";

// Edge-safe auth check only (see auth.config.ts) — the full auth.ts config
// (Prisma adapter, Email provider) can't load in this runtime.
const { auth } = NextAuth(authConfig);

// "/guided" is deliberately NOT here: the intake wizard supports anonymous,
// local-draft-only use. Only submitting it (a server action) requires auth.
const PRIVATE_PREFIXES = ["/dashboard", "/journal", "/readings", "/settings", "/recommendations", "/path", "/you", "/bookings", "/pro", "/notifications", "/checkout"];
const ADMIN_PREFIXES = ["/admin"];

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isPrivate = PRIVATE_PREFIXES.some((p) => pathname.startsWith(p));
  const isAdmin = ADMIN_PREFIXES.some((p) => pathname.startsWith(p));

  if (!req.auth && (isPrivate || isAdmin)) {
    const signInUrl = new URL("/sign-in", req.nextUrl.origin);
    signInUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(signInUrl);
  }

  // Staff roles are granular and checked server-side on every admin page and
  // action (see lib/authz.ts); the edge proxy only requires a session here.

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
