import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateProfile } from "@/lib/actions/settings";
import { DeleteAccountButton } from "@/components/delete-account-button";

export const metadata: Metadata = { title: "Privacy & settings" };

export default async function SettingsPage() {
  const session = await auth();
  if (!session) return null;

  const [profile, consents] = await Promise.all([
    prisma.userProfile.findUnique({ where: { userId: session.user.id } }),
    prisma.consentRecord.findMany({ where: { userId: session.user.id }, orderBy: { grantedAt: "desc" } }),
  ]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass-600">Your account</p>
      <h1 className="mt-2 font-display text-3xl text-ink-900">Privacy &amp; settings</h1>

      <section className="mt-8">
        <h2 className="font-display text-xl text-ink-900">Profile</h2>
        <form action={updateProfile} className="mt-4 space-y-4">
          <div>
            <label htmlFor="displayName" className="block text-sm font-medium text-ink-700">
              Display name
            </label>
            <input
              id="displayName"
              name="displayName"
              defaultValue={profile?.displayName ?? session.user.name ?? ""}
              className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-parchment-50 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="accessibilityNeeds" className="block text-sm font-medium text-ink-700">
              Accessibility needs
            </label>
            <textarea
              id="accessibilityNeeds"
              name="accessibilityNeeds"
              rows={3}
              defaultValue={profile?.accessibilityNeeds ?? ""}
              className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-parchment-50 px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" name="reducedMotion" defaultChecked={profile?.reducedMotion ?? false} />
            Prefer reduced motion
          </label>

          <div>
            <label htmlFor="preferredContactComfort" className="block text-sm font-medium text-ink-700">
              Default touch comfort
            </label>
            <select
              id="preferredContactComfort"
              name="preferredContactComfort"
              defaultValue={profile?.preferredContactComfort ?? "NO_PREFERENCE"}
              className="mt-1 rounded-md border border-[var(--color-line)] bg-parchment-50 px-3 py-2 text-sm"
            >
              <option value="NONE">No physical contact</option>
              <option value="LIGHT_TOUCH">Light touch is fine</option>
              <option value="HANDS_ON">Comfortable with hands-on work</option>
              <option value="NO_PREFERENCE">No preference</option>
            </select>
          </div>

          <div>
            <label htmlFor="preferredIntensity" className="block text-sm font-medium text-ink-700">
              Default intensity
            </label>
            <select
              id="preferredIntensity"
              name="preferredIntensity"
              defaultValue={profile?.preferredIntensity ?? "NO_PREFERENCE"}
              className="mt-1 rounded-md border border-[var(--color-line)] bg-parchment-50 px-3 py-2 text-sm"
            >
              <option value="GENTLE">Gentle</option>
              <option value="MODERATE">Moderate</option>
              <option value="INTENSIVE">Intensive</option>
              <option value="NO_PREFERENCE">No preference</option>
            </select>
          </div>

          <button type="submit" className="rounded-md bg-brass-500 px-5 py-2.5 text-sm font-semibold text-parchment-50 hover:bg-brass-600">
            Save profile
          </button>
        </form>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-xl text-ink-900">Consent history</h2>
        <p className="mt-1 text-sm text-ink-500">Every time you&apos;ve opted into collecting optional personal data or media.</p>
        {consents.length === 0 ? (
          <p className="mt-3 text-sm text-ink-400">No consent has been recorded yet.</p>
        ) : (
          <ul className="mt-3 space-y-1 text-sm text-ink-500">
            {consents.map((c) => (
              <li key={c.id}>
                {c.type.replace(/_/g, " ").toLowerCase()} — granted {c.grantedAt.toLocaleDateString()}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <h2 className="font-display text-xl text-ink-900">Your data</h2>
        <div className="mt-3 flex flex-wrap gap-3">
          <a
            href="/api/journal/export"
            className="rounded-md border border-ink-500/30 px-4 py-2 text-sm font-medium text-ink-700 hover:border-ink-500"
          >
            Export journal (JSON)
          </a>
          <Link
            href="/readings"
            className="rounded-md border border-ink-500/30 px-4 py-2 text-sm font-medium text-ink-700 hover:border-ink-500"
          >
            Manage uploaded media
          </Link>
        </div>
      </section>

      <section className="mt-10 border-t border-[var(--color-line)] pt-8">
        <h2 className="font-display text-xl text-ember-600">Danger zone</h2>
        <div className="mt-3">
          <DeleteAccountButton />
        </div>
      </section>
    </div>
  );
}
