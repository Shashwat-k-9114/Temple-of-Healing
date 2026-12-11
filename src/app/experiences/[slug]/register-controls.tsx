"use client";

import { useState, useTransition } from "react";
import { registerForEvent, cancelRegistration, eventFeedback } from "@/lib/actions/events";

const LABEL: Record<string, string> = { CONFIRMED: "You're registered.", WAITLISTED: "You're on the waitlist — we'll tell you if a place opens.", PENDING_PAYMENT: "Your place is held — complete payment to confirm.", ATTENDED: "You attended.", CANCELLED: "You cancelled." };

export function RegisterControls({ eventId, status, full, paid }: { eventId: string; status: string | null; full: boolean; paid: boolean }) {
  const [pending, start] = useTransition();
  const [s, setS] = useState(status);
  const [error, setError] = useState<string | null>(null);
  const active = s && s !== "CANCELLED";
  return (
    <div>
      {s && <p role="status" className="mb-3 text-sm font-medium">{LABEL[s]}</p>}
      {!active ? (
        <button type="button" className="btn btn-primary w-full" disabled={pending} onClick={() => start(async () => { try { const r = await registerForEvent(eventId); setS(r.status); } catch (e) { if ((e as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw e; setError((e as Error).message); } })}>
          {full ? "Join the waitlist" : paid ? "Register and pay" : "Register"}
        </button>
      ) : (
        s !== "ATTENDED" && <button type="button" className="btn btn-outline w-full" disabled={pending} onClick={() => confirm("Cancel your registration?") && start(async () => { await cancelRegistration(eventId); setS("CANCELLED"); })}>Cancel registration</button>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-[var(--danger)]">{error}</p>}
    </div>
  );
}

export function FeedbackForm({ eventId }: { eventId: string }) {
  const [rating, setRating] = useState(0);
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  if (done) return <p role="status" className="mt-4 text-sm">Thank you for your feedback.</p>;
  return (
    <form action={(fd) => start(async () => { await eventFeedback(fd); setDone(true); })} className="mt-4 space-y-3">
      <p className="label">How was it?</p>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="rating" value={rating} />
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">{[1, 2, 3, 4, 5].map((v) => <button key={v} type="button" role="radio" aria-checked={rating === v} aria-label={`${v} of 5`} onClick={() => setRating(v)} className={`h-10 w-10 rounded-full border ${rating >= v ? "border-[var(--brass)]" : "hairline"}`}>★</button>)}</div>
      <textarea name="feedback" className="field !min-h-20" aria-label="Feedback" maxLength={2000} />
      <button type="submit" className="btn btn-primary btn-sm" disabled={!rating || pending}>Send</button>
    </form>
  );
}
