"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  INTAKE_STEPS,
  GOAL_LABELS,
  DESIRED_EXPERIENCE_LABELS,
  TIME_AVAILABLE_LABELS,
  TOUCH_COMFORT_LABELS,
  INTENSITY_LABELS,
  CAUTION_FLAG_LABELS,
} from "@/lib/intake/steps";
import type { PartialIntakeAnswers } from "@/lib/intake/schema";
import { screenForEmergencyLanguage, EMERGENCY_MESSAGE } from "@/lib/intake/safety";
import { saveIntakeDraft, submitIntakeAndGetRecommendations } from "@/lib/actions/intake";

const DRAFT_KEY = "temple-of-healing:intake-draft";

function loadLocalDraft(): PartialIntakeAnswers | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveLocalDraft(answers: PartialIntakeAnswers) {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(answers));
  } catch {
    // localStorage unavailable (private mode, quota) — draft just won't persist locally.
  }
}

function toggleInArray<T>(arr: T[], value: T): T[] {
  return arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value];
}

export function GuidedWizard({
  initialAnswers,
  initialStep,
  intakeId,
  isSignedIn,
}: {
  initialAnswers: PartialIntakeAnswers;
  initialStep: number;
  intakeId: string | null;
  isSignedIn: boolean;
}) {
  const [answers, setAnswers] = useState<PartialIntakeAnswers>(initialAnswers);
  const [stepIndex, setStepIndex] = useState(Math.min(initialStep, INTAKE_STEPS.length));
  const [currentIntakeId, setCurrentIntakeId] = useState(intakeId);
  const [isPending, startTransition] = useTransition();
  const hydrated = useRef(false);

  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    const local = loadLocalDraft();
    if (local && !intakeId) {
      // Deliberately synchronous: this reconciles React state with
      // localStorage, an external system unavailable during SSR, so the
      // first client render must match the server before this patches in.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAnswers((prev) => ({ ...prev, ...local }));
    }
  }, [intakeId]);

  useEffect(() => {
    saveLocalDraft(answers);
  }, [answers]);

  useEffect(() => {
    if (!isSignedIn) return;
    const handle = setTimeout(() => {
      startTransition(async () => {
        const result = await saveIntakeDraft(currentIntakeId, answers, stepIndex);
        if (result.intakeId && result.intakeId !== currentIntakeId) setCurrentIntakeId(result.intakeId);
      });
    }, 600);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, stepIndex, isSignedIn]);

  const isReview = stepIndex === INTAKE_STEPS.length;
  const step = !isReview ? INTAKE_STEPS[stepIndex] : null;

  const emergency = useMemo(() => screenForEmergencyLanguage(answers.whatYoureCarrying), [answers.whatYoureCarrying]);

  const canGoNext = step?.id === "goals" ? (answers.goals?.length ?? 0) > 0 : true;

  function goNext() {
    setStepIndex((i) => Math.min(i + 1, INTAKE_STEPS.length));
  }
  function goBack() {
    setStepIndex((i) => Math.max(i - 1, 0));
  }

  function handleSubmit() {
    startTransition(async () => {
      await submitIntakeAndGetRecommendations(currentIntakeId, answers);
    });
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <div className="mb-6">
        <div className="flex items-center justify-between text-xs font-mono uppercase tracking-wide text-ink-400">
          <span>{isReview ? "Review" : `Step ${stepIndex + 1} of ${INTAKE_STEPS.length}`}</span>
          <span>{Math.round(((isReview ? INTAKE_STEPS.length : stepIndex) / INTAKE_STEPS.length) * 100)}%</span>
        </div>
        <div
          className="mt-2 h-1.5 w-full rounded-full bg-parchment-200"
          role="progressbar"
          aria-valuenow={stepIndex}
          aria-valuemin={0}
          aria-valuemax={INTAKE_STEPS.length}
        >
          <div
            className="h-full rounded-full bg-brass-500 transition-all"
            style={{ width: `${((isReview ? INTAKE_STEPS.length : stepIndex) / INTAKE_STEPS.length) * 100}%` }}
          />
        </div>
      </div>

      {emergency.triggered && (
        <div role="alert" className="mb-6 rounded-lg border border-ember-500 bg-ember-500/10 p-4 text-sm text-ember-600">
          {EMERGENCY_MESSAGE}
        </div>
      )}

      {!isReview && step && (
        <div>
          <h1 className="font-display text-2xl text-ink-900">{step.title}</h1>
          <p className="mt-2 text-sm text-ink-500">{step.whyWeAsk}</p>

          <div className="mt-6">
            <StepInput stepId={step.id} answers={answers} setAnswers={setAnswers} />
          </div>

          <div className="mt-8 flex items-center justify-between">
            <button
              type="button"
              onClick={goBack}
              disabled={stepIndex === 0}
              className="text-sm font-medium text-ink-500 hover:text-ink-900 disabled:opacity-30"
            >
              Back
            </button>
            <div className="flex gap-3">
              {step.optional && (
                <button type="button" onClick={goNext} className="text-sm font-medium text-ink-400 hover:text-ink-700">
                  Skip
                </button>
              )}
              <button
                type="button"
                onClick={goNext}
                disabled={!canGoNext}
                className="rounded-md bg-brass-500 px-5 py-2.5 text-sm font-semibold uppercase tracking-wide text-parchment-50 hover:bg-brass-600 disabled:opacity-40"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {isReview && (
        <div>
          <h1 className="font-display text-2xl text-ink-900">Review your answers</h1>
          <p className="mt-2 text-sm text-ink-500">Nothing has been submitted yet. Edit any answer before continuing.</p>

          <dl className="mt-6 divide-y divide-[var(--color-line)] rounded-lg border border-[var(--color-line)]">
            {INTAKE_STEPS.map((s, i) => (
              <div key={s.id} className="flex items-start justify-between gap-4 p-4">
                <div>
                  <dt className="font-mono text-xs uppercase tracking-wide text-ink-400">{s.title}</dt>
                  <dd className="mt-1 text-sm text-ink-700">{summarizeAnswer(s.id, answers)}</dd>
                </div>
                <button
                  type="button"
                  onClick={() => setStepIndex(i)}
                  className="shrink-0 text-xs font-medium text-teal-600 hover:underline"
                >
                  Edit
                </button>
              </div>
            ))}
          </dl>

          <div className="mt-8 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStepIndex(INTAKE_STEPS.length - 1)}
              className="text-sm font-medium text-ink-500 hover:text-ink-900"
            >
              Back
            </button>
            <button
              type="button"
              disabled={isPending || (answers.goals?.length ?? 0) === 0}
              onClick={handleSubmit}
              className="rounded-md bg-brass-500 px-6 py-3 text-sm font-semibold uppercase tracking-wide text-parchment-50 hover:bg-brass-600 disabled:opacity-40"
            >
              {isSignedIn ? "See my recommendations" : "Sign in to see recommendations"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function summarizeAnswer(stepId: string, answers: PartialIntakeAnswers): string {
  switch (stepId) {
    case "name":
      return answers.name || "Not provided";
    case "goals":
      return answers.goals && answers.goals.length > 0 ? answers.goals.map((g) => GOAL_LABELS[g]).join(", ") : "None selected";
    case "whatYoureCarrying":
      return answers.whatYoureCarrying || "Skipped";
    case "desiredExperience":
      return answers.desiredExperience ? DESIRED_EXPERIENCE_LABELS[answers.desiredExperience].label : "No preference";
    case "timeAvailable":
      return answers.timeAvailable ? TIME_AVAILABLE_LABELS[answers.timeAvailable] : "No preference";
    case "touchComfort":
      return answers.touchComfort ? TOUCH_COMFORT_LABELS[answers.touchComfort] : "No preference";
    case "intensity":
      return answers.intensity ? INTENSITY_LABELS[answers.intensity] : "No preference";
    case "spiritualOpenness":
      return answers.spiritualOpenness ? `${answers.spiritualOpenness} / 5` : "Not rated";
    case "cautionFlags":
      return answers.cautionFlags && answers.cautionFlags.length > 0
        ? answers.cautionFlags.map((c) => CAUTION_FLAG_LABELS[c]).join(", ")
        : "None";
    case "accessibilityNeeds":
      return answers.accessibilityNeeds || "None provided";
    default:
      return "";
  }
}

function StepInput({
  stepId,
  answers,
  setAnswers,
}: {
  stepId: string;
  answers: PartialIntakeAnswers;
  setAnswers: React.Dispatch<React.SetStateAction<PartialIntakeAnswers>>;
}) {
  switch (stepId) {
    case "name":
      return (
        <input
          type="text"
          value={answers.name ?? ""}
          onChange={(e) => setAnswers((a) => ({ ...a, name: e.target.value }))}
          placeholder="Your name (optional)"
          className="w-full rounded-md border border-[var(--color-line)] bg-parchment-50 px-4 py-3 text-sm"
        />
      );

    case "goals":
      return (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(Object.keys(GOAL_LABELS) as (keyof typeof GOAL_LABELS)[]).map((goal) => {
            const selected = answers.goals?.includes(goal);
            return (
              <button
                key={goal}
                type="button"
                aria-pressed={selected}
                onClick={() => setAnswers((a) => ({ ...a, goals: toggleInArray(a.goals ?? [], goal) }))}
                className={`rounded-md border px-3 py-2 text-left text-sm transition-colors ${
                  selected
                    ? "border-brass-500 bg-brass-500/10 text-ink-900"
                    : "border-[var(--color-line)] text-ink-500 hover:border-brass-400"
                }`}
              >
                {GOAL_LABELS[goal]}
              </button>
            );
          })}
        </div>
      );

    case "whatYoureCarrying":
      return (
        <textarea
          value={answers.whatYoureCarrying ?? ""}
          onChange={(e) => setAnswers((a) => ({ ...a, whatYoureCarrying: e.target.value }))}
          rows={5}
          placeholder="Optional — say as much or as little as you'd like."
          className="w-full rounded-md border border-[var(--color-line)] bg-parchment-50 px-4 py-3 text-sm"
        />
      );

    case "desiredExperience":
      return (
        <div className="space-y-2">
          {(Object.keys(DESIRED_EXPERIENCE_LABELS) as (keyof typeof DESIRED_EXPERIENCE_LABELS)[]).map((key) => (
            <label
              key={key}
              className={`flex cursor-pointer flex-col rounded-md border px-4 py-3 text-sm ${
                answers.desiredExperience === key ? "border-brass-500 bg-brass-500/10" : "border-[var(--color-line)]"
              }`}
            >
              <span className="flex items-center gap-2 font-medium text-ink-900">
                <input
                  type="radio"
                  name="desiredExperience"
                  checked={answers.desiredExperience === key}
                  onChange={() => setAnswers((a) => ({ ...a, desiredExperience: key }))}
                />
                {DESIRED_EXPERIENCE_LABELS[key].label}
              </span>
              <span className="mt-1 pl-6 text-ink-400">{DESIRED_EXPERIENCE_LABELS[key].description}</span>
            </label>
          ))}
        </div>
      );

    case "timeAvailable":
      return (
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(TIME_AVAILABLE_LABELS) as (keyof typeof TIME_AVAILABLE_LABELS)[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={answers.timeAvailable === key}
              onClick={() => setAnswers((a) => ({ ...a, timeAvailable: key }))}
              className={`rounded-md border px-3 py-2 text-sm ${
                answers.timeAvailable === key ? "border-brass-500 bg-brass-500/10 text-ink-900" : "border-[var(--color-line)] text-ink-500"
              }`}
            >
              {TIME_AVAILABLE_LABELS[key]}
            </button>
          ))}
        </div>
      );

    case "touchComfort":
      return (
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(TOUCH_COMFORT_LABELS) as (keyof typeof TOUCH_COMFORT_LABELS)[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={answers.touchComfort === key}
              onClick={() => setAnswers((a) => ({ ...a, touchComfort: key }))}
              className={`rounded-md border px-3 py-2 text-sm ${
                answers.touchComfort === key ? "border-brass-500 bg-brass-500/10 text-ink-900" : "border-[var(--color-line)] text-ink-500"
              }`}
            >
              {TOUCH_COMFORT_LABELS[key]}
            </button>
          ))}
        </div>
      );

    case "intensity":
      return (
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(INTENSITY_LABELS) as (keyof typeof INTENSITY_LABELS)[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={answers.intensity === key}
              onClick={() => setAnswers((a) => ({ ...a, intensity: key }))}
              className={`rounded-md border px-3 py-2 text-sm ${
                answers.intensity === key ? "border-brass-500 bg-brass-500/10 text-ink-900" : "border-[var(--color-line)] text-ink-500"
              }`}
            >
              {INTENSITY_LABELS[key]}
            </button>
          ))}
        </div>
      );

    case "spiritualOpenness":
      return (
        <div>
          <input
            type="range"
            min={1}
            max={5}
            value={answers.spiritualOpenness ?? 3}
            onChange={(e) => setAnswers((a) => ({ ...a, spiritualOpenness: Number(e.target.value) }))}
            className="w-full"
          />
          <div className="mt-2 flex justify-between text-xs text-ink-400">
            <span>Keep it secular</span>
            <span>Fully open</span>
          </div>
        </div>
      );

    case "cautionFlags":
      return (
        <div className="space-y-2">
          {(Object.keys(CAUTION_FLAG_LABELS) as (keyof typeof CAUTION_FLAG_LABELS)[]).map((key) => {
            const checked = answers.cautionFlags?.includes(key) ?? false;
            return (
              <label key={key} className="flex items-center gap-3 rounded-md border border-[var(--color-line)] px-4 py-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => setAnswers((a) => ({ ...a, cautionFlags: toggleInArray(a.cautionFlags ?? [], key) }))}
                />
                {CAUTION_FLAG_LABELS[key]}
              </label>
            );
          })}
        </div>
      );

    case "accessibilityNeeds":
      return (
        <textarea
          value={answers.accessibilityNeeds ?? ""}
          onChange={(e) => setAnswers((a) => ({ ...a, accessibilityNeeds: e.target.value }))}
          rows={4}
          placeholder="Optional"
          className="w-full rounded-md border border-[var(--color-line)] bg-parchment-50 px-4 py-3 text-sm"
        />
      );

    default:
      return null;
  }
}
