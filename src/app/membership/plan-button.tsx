"use client";

import { useState, useTransition } from "react";
import { subscribeToPlan } from "@/lib/actions/commerce";

export function PlanButton({ code, label, primary = true, withCoupon = false }: { code: string; label: string; primary?: boolean; withCoupon?: boolean }) {
  const [pending, start] = useTransition();
  const [coupon, setCoupon] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      {withCoupon && (
        <div className="mb-3">
          <label htmlFor={`coupon-${code}`} className="sr-only">Offer code</label>
          <input id={`coupon-${code}`} value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="Offer code (optional)" className="field !min-h-10 text-sm" />
        </div>
      )}
      <button
        type="button"
        className={`btn ${primary ? "btn-primary" : "btn-outline"} w-full`}
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            try {
              await subscribeToPlan(code, coupon || undefined);
            } catch (e) {
              if ((e as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw e;
              setError((e as Error).message);
            }
          })
        }
      >
        {pending ? "One moment…" : label}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-[var(--danger)]">{error}</p>}
    </div>
  );
}
