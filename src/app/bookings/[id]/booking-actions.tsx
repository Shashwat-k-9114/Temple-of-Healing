"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cancelMyBooking, rescheduleMyBooking, submitReview, sendConsultationMessage } from "@/lib/actions/experts";

export function BookingActions({ bookingId, slots, timeZone, refundNote }: { bookingId: string; slots: string[]; timeZone: string; refundNote: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mode, setMode] = useState<"none" | "cancel" | "reschedule">("none");
  const [reason, setReason] = useState("");
  const [slot, setSlot] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const fmt = (s: string) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone }).format(new Date(s));
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode(mode === "reschedule" ? "none" : "reschedule")} aria-expanded={mode === "reschedule"}>
          Reschedule
        </button>
        <button type="button" className="btn btn-danger btn-sm" onClick={() => setMode(mode === "cancel" ? "none" : "cancel")} aria-expanded={mode === "cancel"}>
          Cancel
        </button>
      </div>
      {mode === "reschedule" && (
        <div className="mt-5">
          <label htmlFor="new-slot" className="label">
            New time
          </label>
          <select id="new-slot" className="field max-w-sm" value={slot} onChange={(e) => setSlot(e.target.value)}>
            <option value="">Choose…</option>
            {slots.map((s) => (
              <option key={s} value={s}>
                {fmt(s)}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-primary btn-sm mt-3"
            disabled={!slot || pending}
            onClick={() =>
              start(async () => {
                const r = await rescheduleMyBooking(bookingId, slot);
                if (r.ok) router.push(`/bookings/${r.id}`);
                else setMsg(r.error);
              })
            }
          >
            Move my consultation
          </button>
        </div>
      )}
      {mode === "cancel" && (
        <div className="mt-5">
          <p className="text-sm">{refundNote}</p>
          <label htmlFor="reason" className="label mt-3">
            Reason (optional)
          </label>
          <input id="reason" className="field max-w-sm" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
          <button
            type="button"
            className="btn btn-danger btn-sm mt-3"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await cancelMyBooking(bookingId, reason);
                if (r.ok) {
                  setMsg(r.refunded ? "Cancelled and refunded." : "Cancelled.");
                  router.refresh();
                } else setMsg(r.error);
              })
            }
          >
            Confirm cancellation
          </button>
        </div>
      )}
      {msg && (
        <p role="status" className="mt-3 text-sm">
          {msg}
        </p>
      )}
    </div>
  );
}

export function ReviewForm({ bookingId }: { bookingId: string }) {
  const [rating, setRating] = useState(0);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="mt-4 space-y-4"
      action={(fd) =>
        start(async () => {
          try {
            await submitReview(fd);
          } catch (e) {
            setError((e as Error).message);
          }
        })
      }
    >
      <input type="hidden" name="bookingId" value={bookingId} />
      <input type="hidden" name="rating" value={rating} />
      <div role="radiogroup" aria-label="Rating" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((v) => (
          <button key={v} type="button" role="radio" aria-checked={rating === v} aria-label={`${v} of 5`} onClick={() => setRating(v)} className={`h-11 w-11 rounded-full border text-lg ${rating >= v ? "border-[var(--brass)] text-[var(--brass-text)]" : "hairline text-[var(--atmo-muted)]"}`}>
            ★
          </button>
        ))}
      </div>
      <label htmlFor="review-body" className="sr-only">
        Review
      </label>
      <textarea id="review-body" name="body" className="field" maxLength={2000} placeholder="What was helpful? (optional)" />
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      <button type="submit" disabled={!rating || pending} className="btn btn-primary btn-sm">
        Publish review
      </button>
    </form>
  );
}

export function MessageThread({ bookingId, messages }: { bookingId: string; viewerId: string; messages: { id: string; mine: boolean; body: string; at: string }[] }) {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-4">
      <ol className="space-y-2">
        {messages.map((m) => (
          <li key={m.id} className={`flex ${m.mine ? "justify-end" : ""}`}>
            <p className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${m.mine ? "bg-[var(--forest)] text-[var(--ivory-50)]" : "surface"}`}>
              {m.body}
              <span className="mt-1 block text-[0.65rem] opacity-70">{new Date(m.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
            </p>
          </li>
        ))}
        {messages.length === 0 && <li className="text-sm text-[var(--atmo-muted)]">No messages yet.</li>}
      </ol>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          start(async () => {
            try {
              await sendConsultationMessage(bookingId, text);
              setText("");
              setError(null);
            } catch (err) {
              setError((err as Error).message);
            }
          });
        }}
      >
        <label htmlFor="msg" className="sr-only">
          Message
        </label>
        <input id="msg" className="field" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
        <button type="submit" className="btn btn-outline" disabled={pending}>
          Send
        </button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-[var(--danger)]">{error}</p>}
    </div>
  );
}
