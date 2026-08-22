import type { NextAuthConfig } from "next-auth";

/**
 * Edge-safe subset of the Auth.js config: no Prisma adapter, no Email/
 * nodemailer provider, no database access. This is imported by
 * middleware.ts, which runs on the Edge runtime and cannot load Node-only
 * modules (Prisma Client, nodemailer's `stream` usage, etc.). The full config
 * with the adapter and real providers lives in auth.ts and is used by
 * everything else (server components, server actions, the auth route
 * handler), which run in the Node runtime.
 */
export const authConfig = {
  session: { strategy: "jwt" },
  pages: {
    signIn: "/sign-in",
    verifyRequest: "/verify-request",
  },
  providers: [],
  callbacks: {
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.userId as string;
        session.user.role = (token.role as "USER" | "ADMIN") ?? "USER";
        session.user.isDemoUser = Boolean(token.isDemoUser);
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
