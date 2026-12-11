"use client";

import { useTransition } from "react";
import { cancelSubscription } from "@/lib/actions/commerce";

export function CancelSubscription({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className="underline" disabled={pending} onClick={() => confirm("Cancel at the end of this period? You'll keep access until then.") && start(() => cancelSubscription(id))}>
      Cancel renewal
    </button>
  );
}
