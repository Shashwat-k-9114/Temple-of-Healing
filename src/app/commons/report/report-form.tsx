"use client";

import { useState, useTransition } from "react";
import { fileReport } from "@/lib/actions/commons";

export function ReportForm({ targetType, targetId }: { targetType: string; targetId: string }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  if (done) return <p role="status" className="surface p-5">Thank you. A moderator will review this.</p>;
  return (
    <form action={(fd) => start(async () => { await fileReport(fd); setDone(true); })} className="space-y-4">
      <input type="hidden" name="targetType" value={targetType} />
      <input type="hidden" name="targetId" value={targetId} />
      <fieldset>
        <legend className="label">What&apos;s wrong?</legend>
        <div className="space-y-2">
          {[["misinformation", "Harmful health misinformation"], ["miracle_claim", "Miracle cure or guaranteed healing claim"], ["fraud", "Fraud or a fake practitioner"], ["harassment", "Harassment or hate"], ["self_harm", "Someone may be at risk of harm"], ["spam", "Spam or selling"], ["other", "Something else"]].map(([v, l], i) => (
            <label key={v} className="flex items-center gap-3"><input type="radio" name="reason" value={v} defaultChecked={i === 0} className="h-4 w-4 accent-[var(--forest)]" />{l}</label>
          ))}
        </div>
      </fieldset>
      <div><label htmlFor="details" className="label">Details (optional)</label><textarea id="details" name="details" maxLength={2000} className="field" /></div>
      <button type="submit" className="btn btn-primary" disabled={pending || !targetId}>Send report</button>
    </form>
  );
}
