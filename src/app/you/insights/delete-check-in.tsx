"use client";

import { useTransition } from "react";
import { deleteCheckIn } from "@/lib/actions/today";

export function DeleteCheckIn({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(() => deleteCheckIn(id))} className="btn btn-quiet btn-sm" aria-label="Delete this check-in">
      Delete
    </button>
  );
}
