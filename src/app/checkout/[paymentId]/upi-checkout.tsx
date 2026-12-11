"use client";

import { useActionState, useState } from "react";
import { submitUpiReference, type UpiActionState } from "@/lib/actions/upi";

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <dt className="text-xs uppercase tracking-[0.14em] text-[var(--atmo-muted)]">{label}</dt>
        <dd className="mt-0.5 truncate font-medium tabular-nums">{value}</dd>
      </div>
      <button
        type="button"
        className="btn btn-outline btn-sm shrink-0"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
          } catch {
            setCopied(false);
          }
        }}
        aria-label={`Copy ${label}`}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

/** Zero-fee direct UPI: scan or tap to pay, then tell us the transaction reference. */
export function UpiCheckout({ paymentId, payUri, qrSvg, vpa, payeeName, amountLabel, reference }: { paymentId: string; payUri: string; qrSvg: string; vpa: string; payeeName: string; amountLabel: string; reference: string }) {
  const [state, action, pending] = useActionState<UpiActionState, FormData>(submitUpiReference.bind(null, paymentId), null);

  return (
    <div className="space-y-8">
      <ol className="space-y-8">
        <li>
          <p className="t-eyebrow">Step 1 · Pay {amountLabel}</p>
          <div className="mt-4 grid items-start gap-6 sm:grid-cols-[13rem_1fr]">
            <figure className="surface mx-auto w-full max-w-[13rem] p-3">
              <div className="aspect-square [&>svg]:h-full [&>svg]:w-full" role="img" aria-label={`UPI QR code to pay ${amountLabel} to ${payeeName}`} dangerouslySetInnerHTML={{ __html: qrSvg }} />
              <figcaption className="mt-2 text-center text-xs text-[var(--atmo-muted)]">Scan with any UPI app</figcaption>
            </figure>
            <div>
              <a href={payUri} className="btn btn-primary w-full sm:w-auto">
                Open my UPI app
              </a>
              <p className="mt-2 text-sm text-[var(--atmo-muted)]">On a phone this opens Google Pay, PhonePe, Paytm, BHIM or your bank&apos;s app with the amount filled in. If it doesn&apos;t, scan the code or pay the UPI ID below.</p>
              <dl className="mt-4 divide-y hairline border-y hairline">
                <CopyRow label="UPI ID" value={vpa} />
                <CopyRow label="Amount" value={amountLabel} />
                <CopyRow label="Reference (add to the note)" value={reference} />
              </dl>
              <p className="mt-2 text-xs text-[var(--atmo-muted)]">Paid to {payeeName}. There is no gateway and no fee: the money goes straight to our bank account.</p>
            </div>
          </div>
        </li>
        <li>
          <p className="t-eyebrow">Step 2 · Tell us the transaction ID</p>
          <p className="mt-3 text-[0.98rem]">After paying, your UPI app shows a 12-digit <strong>UTR</strong> (sometimes called UPI reference or transaction ID). Enter it here so we can match your payment.</p>
          <form action={action} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="utr" className="block text-sm font-medium">
                UPI transaction ID (UTR)
              </label>
              <input id="utr" name="utr" inputMode="numeric" autoComplete="off" required pattern="[0-9 ]{12,15}" placeholder="e.g. 412345678901" className="field mt-1 w-full tabular-nums" aria-describedby="utr-help" />
              <p id="utr-help" className="mt-1 text-xs text-[var(--atmo-muted)]">
                Only enter this after the money has left your account.
              </p>
            </div>
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? "Sending…" : "I've paid"}
            </button>
          </form>
          {state && !state.ok && (
            <p role="alert" className="mt-3 text-sm text-[var(--danger,#9b2c2c)]">
              {state.error}
            </p>
          )}
          {state?.ok && (
            <p role="status" className="mt-3 text-sm">
              {state.message}
            </p>
          )}
        </li>
      </ol>
    </div>
  );
}
