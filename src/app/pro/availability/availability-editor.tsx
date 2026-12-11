"use client";

import { useState, useTransition } from "react";
import { saveAvailability } from "@/lib/actions/experts";

type Rule = { weekday: number; startMin: number; endMin: number };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

export function AvailabilityEditor({ initial }: { initial: Rule[] }) {
  const [rules, setRules] = useState<Rule[]>(initial);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const update = (i: number, patch: Partial<Rule>) => setRules((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <div>
      <ol className="divide-y hairline border-y hairline">
        {DAYS.map((d, wd) => (
          <li key={d} className="grid gap-3 py-4 sm:grid-cols-[9rem_1fr]">
            <p className="font-medium">{d}</p>
            <div className="space-y-2">
              {rules.map((r, i) =>
                r.weekday === wd ? (
                  <div key={i} className="flex flex-wrap items-center gap-2">
                    <label className="sr-only" htmlFor={`s-${i}`}>Start</label>
                    <input id={`s-${i}`} type="time" step={900} value={toTime(r.startMin)} onChange={(e) => update(i, { startMin: toMin(e.target.value) })} className="field !w-auto" />
                    <span aria-hidden="true">–</span>
                    <label className="sr-only" htmlFor={`e-${i}`}>End</label>
                    <input id={`e-${i}`} type="time" step={900} value={toTime(r.endMin)} onChange={(e) => update(i, { endMin: toMin(e.target.value) })} className="field !w-auto" />
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => setRules((x) => x.filter((_, j) => j !== i))}>Remove</button>
                  </div>
                ) : null
              )}
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => setRules((x) => [...x, { weekday: wd, startMin: 600, endMin: 780 }])}>+ Add hours</button>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex items-center gap-3">
        <button type="button" className="btn btn-primary" disabled={pending} onClick={() => start(async () => { await saveAvailability(JSON.stringify(rules)); setMsg("Saved."); })}>Save availability</button>
        {msg && <span role="status" className="text-sm">{msg}</span>}
      </div>
    </div>
  );
}
