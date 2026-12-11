"use client";

import { useState, useTransition } from "react";
import { createSupportTicket } from "@/lib/actions/commerce";

export function SupportForm() {
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (done) return <p role="status" className="surface p-5">Thank you — we&apos;ve received your request and will reply by email.</p>;
  return (
    <form action={(fd) => start(async () => { try { await createSupportTicket(fd); setDone(true); } catch { setError("Please add a subject (3+ characters) and a message (10+)."); } })} className="space-y-4">
      <div>
        <label htmlFor="category" className="label">Topic</label>
        <select id="category" name="category" className="field">
          <option value="general">General</option><option value="account">Account</option><option value="billing">Billing & refunds</option><option value="booking">A booking</option><option value="expert">An expert</option><option value="safety">Safety concern</option><option value="technical">Something isn&apos;t working</option>
        </select>
      </div>
      <div><label htmlFor="subject" className="label">Subject</label><input id="subject" name="subject" required minLength={3} maxLength={160} className="field" /></div>
      <div><label htmlFor="body" className="label">Message</label><textarea id="body" name="body" required minLength={10} maxLength={5000} className="field" /></div>
      <p className="hint">Please don&apos;t include medical details. If you are in danger, call 112.</p>
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      <button type="submit" className="btn btn-primary" disabled={pending}>Send</button>
    </form>
  );
}
