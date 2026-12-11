import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/authz";
import { getPrefs, REASONS, APPROACHES } from "@/lib/today/prefs";
import { updatePreferences } from "@/lib/actions/today";
import { Container } from "@/components/ui/kit";

export const metadata: Metadata = { title: "Preferences" };

export default async function PreferencesPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in?callbackUrl=/you/settings");
  const { prefs } = await getPrefs(viewer.id);
  const atmo = (await cookies()).get("toh_atmo")?.value === "light" ? "light" : "auto";
  return (
    <Container width="text" className="pb-24 pt-10 md:pt-16">
      <Link href="/you" className="t-eyebrow hover:underline">
        You
      </Link>
      <h1 className="t-title mt-3">Preferences</h1>
      <p className="mt-2 text-[var(--atmo-muted)]">These shape Today and Temple Guide. Nothing here is shared.</p>
      <form action={updatePreferences} className="mt-10 space-y-10">
        <fieldset>
          <legend className="t-heading">What brings you here</legend>
          <div className="mt-4 flex flex-wrap gap-2">
            {REASONS.map(([v, l]) => (
              <label key={v} className="relative">
                <input type="checkbox" name="reasons" value={v} defaultChecked={prefs?.reasons.includes(v)} className="peer sr-only" />
                <span className="chip peer-checked:border-[var(--forest)] peer-checked:bg-[var(--forest)] peer-checked:text-[var(--ivory-50)]">{l}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="minutes" className="label">
              Time on most days
            </label>
            <select id="minutes" name="minutes" defaultValue={prefs?.minutes ?? ""} className="field">
              <option value="">No preference</option>
              <option value="2">2 minutes</option>
              <option value="5">5 minutes</option>
              <option value="10">10 minutes</option>
              <option value="20">20 minutes or more</option>
            </select>
          </div>
          <div>
            <label htmlFor="familiarity" className="label">
              Experience
            </label>
            <select id="familiarity" name="familiarity" defaultValue={prefs?.familiarity ?? ""} className="field">
              <option value="">Not set</option>
              <option value="new">New to this</option>
              <option value="some">Some experience</option>
              <option value="experienced">I have a practice</option>
            </select>
          </div>
          <div>
            <label htmlFor="approach" className="label">
              How wellbeing is spoken about
            </label>
            <select id="approach" name="approach" defaultValue={prefs?.approach ?? ""} className="field">
              <option value="">Not set</option>
              {APPROACHES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="language" className="label">
              Language
            </label>
            <select id="language" name="language" defaultValue={prefs?.language ?? "en"} className="field">
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
            </select>
          </div>
          <div>
            <label htmlFor="atmosphere" className="label">
              Evening atmosphere
            </label>
            <select id="atmosphere" name="atmosphere" defaultValue={atmo} className="field">
              <option value="auto">Follow my day (dark in the evening)</option>
              <option value="light">Always light</option>
            </select>
          </div>
        </div>
        <div className="space-y-4">
          <label className="flex items-start gap-3">
            <input type="checkbox" name="reducedMotion" defaultChecked={prefs?.reducedMotion} className="mt-1 h-5 w-5 accent-[var(--forest)]" />
            <span>
              <span className="block font-medium">Reduce motion</span>
              <span className="hint !mt-0 block">Your device setting is always respected too.</span>
            </span>
          </label>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="textFirst" defaultChecked={prefs?.textFirst} className="mt-1 h-5 w-5 accent-[var(--forest)]" />
            <span>
              <span className="block font-medium">Prefer text to sound in sessions</span>
            </span>
          </label>
        </div>
        <button type="submit" className="btn btn-primary">
          Save preferences
        </button>
      </form>
    </Container>
  );
}
