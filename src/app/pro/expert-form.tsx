"use client";

import { useState, useTransition } from "react";

interface Values {
  displayName?: string;
  headline?: string;
  kind?: string;
  profession?: string;
  specialisations?: string[];
  languages?: string[];
  bio?: string;
  yearsExperience?: number | null;
  city?: string | null;
  introVideoUrl?: string | null;
}

export function ExpertForm({ action, values, submitLabel }: { action: (fd: FormData) => Promise<void>; values?: Values; submitLabel: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  return (
    <form
      action={(fd) =>
        start(async () => {
          setError(null);
          setSaved(false);
          try {
            await action(fd);
            setSaved(true);
          } catch (e) {
            if ((e as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw e;
            setError("Please check the highlighted requirements: a headline of at least 10 characters, a bio of at least 80, and at least one language.");
          }
        })
      }
      className="space-y-6"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="displayName" className="label">Professional name</label>
          <input id="displayName" name="displayName" required minLength={2} maxLength={80} defaultValue={values?.displayName} className="field" />
        </div>
        <div>
          <label htmlFor="profession" className="label">Profession</label>
          <input id="profession" name="profession" required maxLength={80} defaultValue={values?.profession} placeholder="e.g. Clinical psychologist, Yoga teacher" className="field" />
        </div>
      </div>
      <fieldset>
        <legend className="label">Category</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            ["REGULATED_CLINICAL", "Regulated healthcare professional", "Psychologists, psychiatrists, physicians, physiotherapists, dietitians, registered AYUSH practitioners. A registration or licence number is required."],
            ["WELLBEING", "Wellbeing professional", "Yoga and meditation teachers, traditional and spiritual educators, coaches. Non-clinical."],
          ].map(([v, l, d]) => (
            <label key={v} className="surface flex cursor-pointer gap-3 p-4 has-[:checked]:border-[var(--forest)]">
              <input type="radio" name="kind" value={v} defaultChecked={(values?.kind ?? "WELLBEING") === v} className="mt-1 h-4 w-4 accent-[var(--forest)]" />
              <span>
                <span className="block font-medium">{l}</span>
                <span className="text-sm text-[var(--atmo-muted)]">{d}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="headline" className="label">Headline</label>
        <input id="headline" name="headline" required minLength={10} maxLength={160} defaultValue={values?.headline} placeholder="One line on who you help and how" className="field" />
      </div>
      <div>
        <label htmlFor="bio" className="label">About you</label>
        <textarea id="bio" name="bio" required minLength={80} maxLength={4000} rows={7} defaultValue={values?.bio} className="field" />
        <p className="hint">Describe your training, approach and who you work with. Don&apos;t promise outcomes or cures — profiles that do are not approved.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="specialisations" className="label">Specialisations</label>
          <input id="specialisations" name="specialisations" defaultValue={values?.specialisations?.join(", ")} placeholder="anxiety, sleep, pranayama" className="field" />
        </div>
        <div>
          <label htmlFor="languages" className="label">Languages</label>
          <input id="languages" name="languages" required defaultValue={values?.languages?.join(", ") ?? "English"} placeholder="English, Hindi" className="field" />
        </div>
        <div>
          <label htmlFor="yearsExperience" className="label">Years of experience</label>
          <input id="yearsExperience" name="yearsExperience" type="number" min={0} max={70} defaultValue={values?.yearsExperience ?? ""} className="field" />
        </div>
        <div>
          <label htmlFor="city" className="label">City (optional)</label>
          <input id="city" name="city" maxLength={80} defaultValue={values?.city ?? ""} className="field" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="introVideoUrl" className="label">Introduction video (YouTube or Vimeo, optional)</label>
          <input id="introVideoUrl" name="introVideoUrl" type="url" defaultValue={values?.introVideoUrl ?? ""} className="field" />
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      <div className="flex items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : submitLabel}</button>
        {saved && <span role="status" className="text-sm text-[var(--atmo-muted)]">Saved.</span>}
      </div>
    </form>
  );
}
