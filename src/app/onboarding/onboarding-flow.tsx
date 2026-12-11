"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveOnboarding } from "@/lib/actions/today";
import { Mark } from "@/components/art/motifs";

type Approach = "scientific" | "traditional" | "spiritual" | "secular" | "open";
type Familiarity = "new" | "some" | "experienced";

interface Props {
  reasons: readonly (readonly [string, string])[];
  approaches: readonly (readonly [string, string, string])[];
  initialLang: "en" | "hi";
}

const MOODS = [
  [1, "Heavy"],
  [2, "Low"],
  [3, "Steady"],
  [4, "Light"],
  [5, "Bright"],
] as const;

export function OnboardingFlow({ reasons, approaches, initialLang }: Props) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [pending, start] = useTransition();
  const [picked, setPicked] = useState<string[]>([]);
  const [mood, setMood] = useState<number | undefined>();
  const [minutes, setMinutes] = useState<number | undefined>();
  const [approach, setApproach] = useState<Approach | undefined>();
  const [familiarity, setFamiliarity] = useState<Familiarity | undefined>();
  const [language, setLanguage] = useState<"en" | "hi">(initialLang);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [textFirst, setTextFirst] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const steps = ["reasons", "mood", "time", "approach", "familiarity", "comfort"] as const;
  const total = steps.length;

  function finish() {
    setError(null);
    start(async () => {
      try {
        await saveOnboarding({ reasons: picked, mood, minutes, approach, familiarity, language, reducedMotion, textFirst });
        router.push("/today?welcome=1");
      } catch {
        setError("Something went wrong saving your preferences. Please try again.");
      }
    });
  }

  const next = () => (step < total - 1 ? setStep(step + 1) : finish());
  const back = () => setStep(Math.max(0, step - 1));

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-8rem)] max-w-xl flex-col px-5 pb-10 pt-8 sm:pt-14">
      <div className="flex items-center justify-between">
        <Mark size={26} className="text-[var(--atmo-accent)]" />
        <button type="button" onClick={() => router.push("/today")} className="text-sm text-[var(--atmo-muted)] underline-offset-4 hover:underline">
          Skip for now
        </button>
      </div>

      <div className="mt-8 flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1} aria-label={`Step ${step + 1} of ${total}`}>
        {steps.map((s, i) => (
          <span key={s} className={`h-[3px] flex-1 rounded-full transition-colors duration-500 ${i <= step ? "bg-[var(--atmo-accent)]" : "bg-[var(--line-strong)]"}`} />
        ))}
      </div>

      <div key={step} className="rise mt-10 flex-1">
        {steps[step] === "reasons" && (
          <fieldset>
            <legend className="t-title">What brings you to the temple?</legend>
            <p className="t-lede mt-3">Choose any that feel true. You can change this later.</p>
            <div className="mt-8 flex flex-wrap gap-2.5">
              {reasons.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className="chip"
                  aria-pressed={picked.includes(value)}
                  onClick={() => setPicked((p) => (p.includes(value) ? p.filter((x) => x !== value) : [...p, value]))}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {steps[step] === "mood" && (
          <fieldset>
            <legend className="t-title">How are you arriving today?</legend>
            <p className="t-lede mt-3">Entirely optional, and private. It only helps us suggest something gentle.</p>
            <div className="mt-8 grid grid-cols-5 gap-2" role="radiogroup" aria-label="Mood">
              {MOODS.map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={mood === v}
                  onClick={() => setMood(mood === v ? undefined : v)}
                  className={`flex flex-col items-center gap-2 rounded-[var(--radius-md)] border px-1 py-4 text-sm transition-colors ${mood === v ? "border-[var(--forest)] bg-[var(--forest)] text-[var(--ivory-50)]" : "hairline hover:border-[var(--atmo-accent)]"}`}
                >
                  <span aria-hidden="true" className="block rounded-full bg-current" style={{ width: 6 + v * 3, height: 6 + v * 3, opacity: 0.35 + v * 0.12 }} />
                  {label}
                </button>
              ))}
            </div>
            <p className="hint mt-6">If you are in distress right now, please reach out to someone: in India, Tele-MANAS is free and available 24×7 on 14416. In an emergency, call 112.</p>
          </fieldset>
        )}

        {steps[step] === "time" && (
          <fieldset>
            <legend className="t-title">How much time feels right on most days?</legend>
            <div className="mt-8 grid grid-cols-2 gap-3">
              {[
                [2, "A breath", "2 minutes"],
                [5, "A pause", "5 minutes"],
                [10, "A sitting", "10 minutes"],
                [20, "An hour's quiet", "20 minutes or more"],
              ].map(([v, t, s]) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={minutes === v}
                  onClick={() => setMinutes(v as number)}
                  className={`rounded-[var(--radius-md)] border p-5 text-left transition-colors ${minutes === v ? "border-[var(--forest)] bg-[var(--forest)] text-[var(--ivory-50)]" : "hairline hover:border-[var(--atmo-accent)]"}`}
                >
                  <span className="block font-display text-xl">{t}</span>
                  <span className="mt-1 block text-sm opacity-75">{s}</span>
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {steps[step] === "approach" && (
          <fieldset>
            <legend className="t-title">How do you like wellbeing to be spoken about?</legend>
            <div className="mt-8 space-y-2.5">
              {approaches.map(([value, label, desc]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={approach === value}
                  onClick={() => setApproach(value as Approach)}
                  className={`flex w-full items-baseline justify-between gap-4 rounded-[var(--radius-md)] border px-5 py-4 text-left transition-colors ${approach === value ? "border-[var(--forest)] bg-[var(--forest)] text-[var(--ivory-50)]" : "hairline hover:border-[var(--atmo-accent)]"}`}
                >
                  <span className="font-display text-lg">{label}</span>
                  <span className="text-sm opacity-75">{desc}</span>
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {steps[step] === "familiarity" && (
          <fieldset>
            <legend className="t-title">How familiar are you with practices like meditation or pranayama?</legend>
            <div className="mt-8 space-y-2.5">
              {[
                ["new", "New to this", "Start gently, explain as we go."],
                ["some", "I've tried a few things", "Some guidance, some space."],
                ["experienced", "I have a practice", "Less instruction, more silence."],
              ].map(([v, l, d]) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={familiarity === v}
                  onClick={() => setFamiliarity(v as Familiarity)}
                  className={`w-full rounded-[var(--radius-md)] border px-5 py-4 text-left transition-colors ${familiarity === v ? "border-[var(--forest)] bg-[var(--forest)] text-[var(--ivory-50)]" : "hairline hover:border-[var(--atmo-accent)]"}`}
                >
                  <span className="block font-display text-lg">{l}</span>
                  <span className="text-sm opacity-75">{d}</span>
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {steps[step] === "comfort" && (
          <fieldset>
            <legend className="t-title">A few comforts</legend>
            <div className="mt-8 space-y-6">
              <div>
                <p className="label">Language</p>
                <div className="flex gap-2">
                  {[
                    ["en", "English"],
                    ["hi", "हिन्दी"],
                  ].map(([v, l]) => (
                    <button key={v} type="button" className="chip" aria-pressed={language === v} onClick={() => setLanguage(v as "en" | "hi")}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex items-start gap-3">
                <input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--forest)]" checked={reducedMotion} onChange={(e) => setReducedMotion(e.target.checked)} />
                <span>
                  <span className="block font-medium">Reduce motion</span>
                  <span className="hint !mt-0 block">Keep animations to a minimum.</span>
                </span>
              </label>
              <label className="flex items-start gap-3">
                <input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--forest)]" checked={textFirst} onChange={(e) => setTextFirst(e.target.checked)} />
                <span>
                  <span className="block font-medium">Prefer text to sound</span>
                  <span className="hint !mt-0 block">Sessions start with captions and no audio. You can always turn sound on.</span>
                </span>
              </label>
            </div>
          </fieldset>
        )}
      </div>

      {error && (
        <p role="alert" className="mb-4 text-sm text-[var(--danger)]">
          {error}
        </p>
      )}

      <div className="sticky bottom-[calc(var(--tabbar-h)+var(--safe-bottom)+0.75rem)] mt-10 flex items-center justify-between gap-3 lg:bottom-6">
        <button type="button" onClick={back} disabled={step === 0} className="btn btn-quiet disabled:invisible">
          Back
        </button>
        <button type="button" onClick={next} disabled={pending} className="btn btn-primary min-w-[9rem]">
          {step === total - 1 ? (pending ? "Preparing…" : "Enter the temple") : "Continue"}
        </button>
      </div>
    </div>
  );
}
