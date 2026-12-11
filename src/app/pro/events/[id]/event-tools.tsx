"use client";

import { useTransition } from "react";
import { markAttendance, cancelEvent } from "@/lib/actions/events";

export function AttendanceToggle({ id, attended }: { id: string; attended: boolean }) {
  const [pending, start] = useTransition();
  return <button type="button" className="btn btn-outline btn-sm" aria-pressed={attended} disabled={pending} onClick={() => start(() => markAttendance(id, !attended))}>{attended ? "Attended ✓" : "Mark attended"}</button>;
}

export function CancelEventButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return <button type="button" className="btn btn-danger" disabled={pending} onClick={() => confirm("Cancel this event? Everyone registered will be notified and refunded.") && start(() => cancelEvent(id))}>Cancel event and refund everyone</button>;
}
