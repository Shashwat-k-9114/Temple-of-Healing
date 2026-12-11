"use client";

import { useState } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";

type RazorpayCtor = new (opts: Record<string, unknown>) => { open: () => void };

/** Live Razorpay Checkout. Only rendered when the live provider is enabled by an administrator. */
export function RazorpayCheckout({ paymentId, orderId, amount, keyId, name, email }: { paymentId: string; orderId: string; amount: number; keyId: string; name: string; email: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" onLoad={() => setReady(true)} />
      <button
        type="button"
        className="btn btn-primary"
        disabled={!ready}
        onClick={() => {
          const Rzp = (window as unknown as { Razorpay: RazorpayCtor }).Razorpay;
          new Rzp({
            key: keyId,
            amount,
            currency: "INR",
            order_id: orderId,
            name: "Temple of Healing",
            description: name,
            prefill: { email },
            handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
              const res = await fetch("/api/payments/razorpay/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paymentId, ...resp }) });
              if (res.ok) router.push((await res.json()).next);
              else setError("We couldn't verify the payment. If money was deducted, it will be reconciled automatically — please contact support.");
            },
          }).open();
        }}
      >
        Pay securely
      </button>
      {error && <p role="alert" className="mt-3 text-sm text-[var(--danger)]">{error}</p>}
    </div>
  );
}
