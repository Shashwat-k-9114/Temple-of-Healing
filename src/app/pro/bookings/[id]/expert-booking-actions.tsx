"use client";

import { useState, useTransition } from "react";
import { cancelMyBooking, closeBooking } from "@/lib/actions/experts";

export function ExpertBookingActions({ bookingId, status, started }: { bookingId: string; status: string; started: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  if (status !== "CONFIRMED") return null;
  return (
    <>
      {started ? (
        <>
          <button type="button" className="btn btn-outline" disabled={pending} onClick={() => start(async () => { await closeBooking(bookingId, "COMPLETED"); setMsg("Marked complete."); })}>Mark completed</button>
          <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => start(async () => { await closeBooking(bookingId, "NO_SHOW"); setMsg("Marked as missed."); })}>Client didn&apos;t attend</button>
        </>
      ) : (
        <button
          type="button"
          className="btn btn-danger"
          disabled={pending}
          onClick={() => {
            const reason = prompt("Reason for cancelling (shared with the client):") ?? "";
            if (!reason) return;
            start(async () => {
              const r = await cancelMyBooking(bookingId, reason, true);
              setMsg(r.ok ? "Cancelled — the client has been refunded in full." : r.error);
            });
          }}
        >
          Cancel appointment
        </button>
      )}
      {msg && <p role="status" className="w-full text-sm">{msg}</p>}
    </>
  );
}
