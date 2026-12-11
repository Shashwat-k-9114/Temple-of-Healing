"use client";

import { useState, useTransition } from "react";
import { enrollInJourney, pauseJourney, leaveJourney, completeJourneyDay } from "@/lib/actions/journeys";

export function JourneyControls({ journeyId, enrolled, paused, completed }: { journeyId: string; enrolled: boolean; paused: boolean; completed: boolean }) {
  const [pending, start] = useTransition();
  const [time, setTime] = useState("evening");
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      setError(null);
      try {
        await fn();
      } catch (e) {
        setError((e as Error).message || "Something went wrong.");
      }
    });

  if (!enrolled) {
    return (
      <div>
        <fieldset>
          <legend className="label">When would you like to practise?</legend>
          <div className="flex flex-wrap gap-2">
            {["morning", "afternoon", "evening"].map((t) => (
              <button key={t} type="button" className="chip capitalize" aria-pressed={time === t} onClick={() => setTime(t)}>
                {t}
              </button>
            ))}
          </div>
        </fieldset>
        <button type="button" className="btn btn-primary mt-5" disabled={pending} onClick={() => run(() => enrollInJourney(journeyId, time))}>
          {pending ? "Beginning…" : "Begin this journey"}
        </button>
        {error && <p role="alert" className="mt-3 text-sm text-[var(--danger)]">{error}</p>}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      {!completed && (
        <button type="button" className="btn btn-outline btn-sm" disabled={pending} onClick={() => run(() => pauseJourney(journeyId, !paused))}>
          {paused ? "Resume" : "Pause"}
        </button>
      )}
      <button
        type="button"
        className="btn btn-quiet btn-sm"
        disabled={pending}
        onClick={() => {
          if (confirm("Leave this journey? Your reflections for it will be deleted.")) run(() => leaveJourney(journeyId));
        }}
      >
        Leave
      </button>
      {error && <p role="alert" className="w-full text-sm text-[var(--danger)]">{error}</p>}
    </div>
  );
}

export function DayCompleteForm({ dayId, initialReflection, done }: { dayId: string; initialReflection: string; done: boolean }) {
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  return (
    <form
      action={(fd) =>
        start(async () => {
          await completeJourneyDay(fd);
          setSaved(true);
        })
      }
      className="mt-4"
    >
      <input type="hidden" name="dayId" value={dayId} />
      <label htmlFor="reflection" className="sr-only">
        Your reflection
      </label>
      <textarea id="reflection" name="reflection" defaultValue={initialReflection} className="field" placeholder="Write as much or as little as you like. Private to you." maxLength={4000} />
      <div className="mt-3 flex items-center gap-3">
        <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
          {done ? "Update reflection" : "Mark day complete"}
        </button>
        {saved && <span role="status" className="text-sm text-[var(--atmo-muted)]">Saved.</span>}
      </div>
    </form>
  );
}
