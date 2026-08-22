import type { Metadata } from "next";
import { signIn } from "@/lib/auth";
import { GuideAvatar } from "@/components/guide-avatar";

export const metadata: Metadata = { title: "Sign in" };

const demoLoginEnabled = process.env.DEMO_LOGIN_ENABLED !== "false";
const hasRealEmailServer = Boolean(process.env.EMAIL_SERVER);

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const { callbackUrl } = await searchParams;

  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center">
      <GuideAvatar variant="bust" className="h-24 w-24" />
      <h1 className="mt-6 font-display text-3xl text-ink-900">Sign in</h1>
      <p className="mt-2 text-ink-500">
        Signing in lets you save a path, keep a private journal, and resume a guided discovery later. Browsing the library never requires an
        account.
      </p>

      <form
        action={async (formData) => {
          "use server";
          await signIn("email", { email: formData.get("email"), redirectTo: callbackUrl || "/dashboard" });
        }}
        className="mt-8 flex w-full flex-col gap-3"
      >
        <label htmlFor="email" className="sr-only">
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          placeholder="you@example.com"
          className="rounded-md border border-[var(--color-line)] bg-parchment-50 px-4 py-3 text-sm"
        />
        <button
          type="submit"
          className="rounded-md bg-brass-500 px-4 py-3 text-sm font-semibold uppercase tracking-wide text-parchment-50 hover:bg-brass-600"
        >
          Send me a sign-in link
        </button>
      </form>

      {demoLoginEnabled && (
        <>
          <div className="my-6 flex w-full items-center gap-3 text-xs uppercase tracking-wide text-ink-400">
            <span className="h-px flex-1 bg-[var(--color-line)]" />
            or
            <span className="h-px flex-1 bg-[var(--color-line)]" />
          </div>

          <form
            action={async () => {
              "use server";
              await signIn("demo-guest", { redirectTo: callbackUrl || "/dashboard" });
            }}
            className="w-full"
          >
            <button
              type="submit"
              className="w-full rounded-md border border-teal-500/50 px-4 py-3 text-sm font-semibold uppercase tracking-wide text-teal-600 hover:border-teal-500"
            >
              Continue as demo guest
            </button>
          </form>
          <p className="mt-2 text-xs text-ink-400">No email needed. Demo data is clearly marked and safe to explore.</p>
        </>
      )}

      {!hasRealEmailServer && (
        <p className="mt-8 text-xs text-ink-400">
          No email service is configured in this environment: a real sign-in link is generated, but it&apos;s printed to the server console
          instead of emailed. Check your terminal after submitting.
        </p>
      )}
    </div>
  );
}
