"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { requestBooking } from "@/lib/actions/experts";

export function SlotPicker({ serviceId, timeZone, slots, preselected, priceLabel }: { serviceId: string; timeZone: string; slots: string[]; preselected: string | null; priceLabel: string }) {
  const router = useRouter();
  const byDay = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const s of slots) {
      const key = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(s));
      m.set(key, [...(m.get(key) ?? []), s]);
    }
    return m;
  }, [slots, timeZone]);
  const days = [...byDay.keys()];
  const preDay = preselected ? days.find((d) => byDay.get(d)?.includes(preselected)) : undefined;
  const [day, setDay] = useState<string | undefined>(preDay ?? days[0]);
  const [slot, setSlot] = useState<string | null>(preselected && slots.includes(preselected) ? preselected : null);
  const [note, setNote] = useState("");
  const [consent, setConsent] = useState(false);
  const [coupon, setCoupon] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const dayLabel = (d: string) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
  const timeLabel = (s: string) => new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone }).format(new Date(s));

  if (slots.length === 0) return <p className="text-[var(--atmo-muted)]">There are no openings in the next three weeks. Please check back soon.</p>;

  return (
    <div>
      <fieldset>
        <legend className="label">Choose a day</legend>
        <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {days.map((d) => (
            <button key={d} type="button" className="chip shrink-0" aria-pressed={day === d} onClick={() => { setDay(d); setSlot(null); }}>
              {dayLabel(d)}
            </button>
          ))}
        </div>
      </fieldset>
      {day && (
        <fieldset className="mt-6">
          <legend className="label">Choose a time ({timeZone.replace("_", " ")})</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {byDay.get(day)!.map((s) => (
              <button key={s} type="button" className="chip justify-center" aria-pressed={slot === s} onClick={() => setSlot(s)}>
                {timeLabel(s)}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <div className="mt-8 space-y-5">
        <div>
          <label htmlFor="note" className="label">
            Anything you&apos;d like the professional to know? (optional, private)
          </label>
          <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} className="field" />
        </div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[var(--forest)]" />
          <span>I&apos;m happy for this professional to send me follow-up messages after our consultation. (You can still message them either way.)</span>
        </label>
        <div className="max-w-xs">
          <label htmlFor="coupon" className="label">
            Offer code (optional)
          </label>
          <input id="coupon" value={coupon} onChange={(e) => setCoupon(e.target.value)} className="field" />
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-5 text-sm text-[var(--danger)]">
          {error}
        </p>
      )}
      <div className="sticky bottom-[calc(var(--tabbar-h)+var(--safe-bottom)+0.5rem)] mt-8 flex items-center justify-between gap-4 rounded-[var(--radius-lg)] border hairline bg-[var(--atmo-surface)] px-5 py-4 lg:bottom-4">
        <p className="text-sm">{slot ? `${dayLabel(day!)} · ${timeLabel(slot)} · ${priceLabel}` : "Choose a time to continue"}</p>
        <button
          type="button"
          disabled={!slot || pending}
          className="btn btn-primary"
          onClick={() =>
            start(async () => {
              setError(null);
              const res = await requestBooking({ serviceId, startsAt: slot, note: note || undefined, followUpConsent: consent, couponCode: coupon || undefined });
              if (res.ok) router.push(res.next);
              else setError(res.error);
            })
          }
        >
          {pending ? "Holding your time…" : "Continue"}
        </button>
      </div>
    </div>
  );
}
