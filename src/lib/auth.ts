import NextAuth from "next-auth";
import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Email from "next-auth/providers/email";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { authConfig } from "@/lib/auth.config";

/**
 * Auth strategy for this app:
 *  - Email (magic link) is the real, production-shape sign-in method.
 *    If EMAIL_SERVER is unset we don't fail — we fall back to logging the
 *    sign-in link to the server console, so the flow is testable without any
 *    paid email service. This is DEMO delivery, not a security bypass: a
 *    real token is still generated and still has to be clicked.
 *  - An explicit "Continue as demo guest" Credentials provider gives
 *    reviewers a one-click account. It is gated behind DEMO_LOGIN_ENABLED
 *    (defaults to on) so a production deployment can turn it off outright
 *    rather than relying on hidden logic. It never accepts a password and
 *    never elevates to admin.
 */

const demoLoginEnabled = process.env.DEMO_LOGIN_ENABLED !== "false";

const hasRealEmailServer = Boolean(process.env.EMAIL_SERVER);

const providers: NextAuthConfig["providers"] = [
  Email({
    // Auth.js's Email provider requires a truthy `server` value even when
    // sendVerificationRequest is overridden below (demo mode never actually
    // connects to this placeholder — see the override).
    server: hasRealEmailServer ? process.env.EMAIL_SERVER : "smtp://localhost:1025",
    from: process.env.EMAIL_FROM ?? "Temple of Healing <no-reply@example.com>",
    sendVerificationRequest: hasRealEmailServer
      ? undefined
      : async ({ identifier, url }) => {
          console.log("\n──────────────────────────────────────────────");
          console.log(`  Demo mode: no EMAIL_SERVER configured.`);
          console.log(`  Sign-in link for ${identifier}:`);
          console.log(`  ${url}`);
          console.log("──────────────────────────────────────────────\n");

          // Test-only escape hatch: the Playwright suite needs the generated
          // link without a real inbox. Writing it to disk only happens when
          // E2E_WRITE_AUTH_LINK is explicitly set (playwright.config.ts sets
          // it for the dev server it spawns) — never on by default, and
          // pointless in a real deployment since nothing sets that env var.
          if (process.env.E2E_WRITE_AUTH_LINK === "true") {
            writeFileSync(path.join(process.cwd(), ".e2e-auth-link.json"), JSON.stringify({ identifier, url }));
          }
        },
  }),
];

if (demoLoginEnabled) {
  providers.push(
    Credentials({
      id: "demo-guest",
      name: "Demo guest",
      credentials: {},
      async authorize() {
        const demoEmail = "demo-guest@temple-of-healing.local";
        const user = await prisma.user.upsert({
          where: { email: demoEmail },
          update: {},
          create: {
            email: demoEmail,
            name: "Demo Guest",
            isDemoUser: true,
            emailVerified: new Date(),
          },
        });
        return { id: user.id, email: user.email, name: user.name };
      },
    })
  );
}

export const config = {
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  // JWT sessions, not database sessions: the Credentials ("demo guest")
  // provider requires JWT strategy in Auth.js, since credential sign-ins
  // don't go through the adapter's account-linking flow. The Prisma adapter
  // is still used for User/Account/VerificationToken storage (real magic-link
  // emails and future OAuth providers work unchanged); only the Session table
  // goes unused.
  providers,
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user }) {
      if (user?.id) {
        const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { role: true, isDemoUser: true } });
        token.userId = user.id;
        token.role = dbUser?.role ?? "USER";
        token.isDemoUser = dbUser?.isDemoUser ?? false;
      }
      return token;
    },
  },
} satisfies NextAuthConfig;

export const { handlers, auth, signIn, signOut } = NextAuth(config);
