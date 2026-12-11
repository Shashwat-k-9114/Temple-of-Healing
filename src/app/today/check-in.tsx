"use client";

import { useState, useTransition } from "react";
import { saveCheckIn } from "@/lib/actions/today";

const LEVELS = [1, 2, 3, 4, 5];
const MOOD_WORDS = ["Heavy", "Low", "Steady", "Light", "Bright"];
const ENERGY_WORDS = ["Depleted", "Tired", "Even", "Awake", "Vital"];

function Scale({ label, value, onChange, words }: { label: string; value: number | null; onChange: (v: number) => void; words: string[] }) {
  return (
    <div className="mt-5">
      <p className="label" id={`l-${label}`}>
        {label} {value ? <span className="font-normal text-[var(--atmo-muted)]">— {words[value - 1]}</span> : null}
      </p>
      <div role="radiogroup" aria-labelledby={`l-${label}`} className="flex gap-2">
        {LEVELS.map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            aria-label={`${words[v - 1]} (${v} of 5)`}
            onClick={() => onChange(v)}
            className={`flex h-11 flex-1 items-center justify-center rounded-full border transition-colors ${value === v ? "border-[var(--forest)] bg-[var(--forest)] text-[var(--ivory-50)]" : "hairline hover:border-[var(--atmo-accent)]"}`}
          >
            <span aria-hidden="true" className="rounded-full bg-current" style={{ width: 4 + v * 2.2, height: 4 + v * 2.2, opacity: 0.45 + v * 0.1 }} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function CheckIn({ labels }: { labels: { mood: string; energy: string; save: string } }) {
  const [mood, setMood] = useState<number | null>(null);
  const [energy, setEnergy] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function submit() {
    if (!mood) return;
    const fd = new FormData();
    fd.set("mood", String(mood));
    if (energy) fd.set("energy", String(energy));
    setError(null);
    start(async () => {
      try {
        await saveCheckIn(fd);
      } catch {
        setError("Couldn't save just now. Please try again.");
      }
    });
  }

  return (
    <div>
      <Scale label={labels.mood} value={mood} onChange={setMood} words={MOOD_WORDS} />
      <Scale label={labels.energy} value={energy} onChange={setEnergy} words={ENERGY_WORDS} />
      {error && (
        <p role="alert" className="mt-3 text-sm text-[var(--danger)]">
          {error}
        </p>
      )}
      <button type="button" onClick={submit} disabled={!mood || pending} className="btn btn-primary btn-sm mt-5">
        {pending ? "Saving…" : labels.save}
      </button>
    </div>
  );
}
